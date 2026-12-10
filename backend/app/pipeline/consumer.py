"""Redis Streams consumer — reads raw-observations, normalises, deduplicates, writes to DB.

Dead-letter: message is moved to raw-observations-dead after MAX_RETRIES failures.
Failure count tracked in a Redis hash.
"""

import json
import logging
from datetime import UTC, datetime

import redis
from sqlalchemy import text

from app.collectors.base import DEAD_STREAM, STREAM
from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.pipeline.dedup import make_event_id, mark_processed
from app.pipeline.normalize import normalize_ioc

log = logging.getLogger(__name__)
MAX_RETRIES = 5
_FAIL_KEY = "consumer:failures"


def _redis() -> redis.Redis:
    return redis.from_url(str(settings.redis_url), decode_responses=True)


async def _write_vulnerability(
    session, data: dict, source_url: str, retrieved_at: datetime
) -> None:
    cve = data.get("id") or data.get("cveId", "")
    if not cve:
        return
    await session.execute(
        text("""
            INSERT INTO vulnerabilities (cve_id, description, cvss_base_score, source_url, retrieved_at)
            VALUES (:cve, :desc, :cvss, :src, :ret)
            ON CONFLICT (cve_id) DO UPDATE SET
              description = EXCLUDED.description,
              cvss_base_score = EXCLUDED.cvss_base_score,
              source_url = EXCLUDED.source_url,
              retrieved_at = EXCLUDED.retrieved_at
        """),
        {
            "cve": cve,
            "desc": (data.get("descriptions") or [{}])[0].get("value", ""),
            "cvss": _extract_cvss(data),
            "src": source_url,
            "ret": retrieved_at,
        },
    )


def _extract_cvss(cve: dict) -> float | None:
    for metric_key in ("cvssMetricV31", "cvssMetricV30", "cvssMetricV2"):
        metrics = cve.get("metrics", {}).get(metric_key, [])
        if metrics:
            return metrics[0].get("cvssData", {}).get("baseScore")
    return None


async def _write_kev_entry(session, data: dict, source_url: str, retrieved_at: datetime) -> None:
    from datetime import date as date_type

    cve = data.get("cveID", "")
    if not cve:
        return
    raw_date = data.get("dateAdded")
    parsed_date = date_type.fromisoformat(raw_date) if raw_date else None
    await session.execute(
        text("""
            INSERT INTO kev_entries (cve_id, date_added, vendor_project, product,
              vulnerability_name, known_ransomware_campaign_use, source_url, retrieved_at)
            VALUES (:cve, :date, :vendor, :product, :vname, :ransom, :src, :ret)
            ON CONFLICT (cve_id) DO NOTHING
        """),
        {
            "cve": cve,
            "date": parsed_date,
            "vendor": data.get("vendorProject"),
            "product": data.get("product"),
            "vname": data.get("vulnerabilityName"),
            "ransom": data.get("knownRansomwareCampaignUse"),
            "src": source_url,
            "ret": retrieved_at,
        },
    )


async def _write_ioc(session, data: dict, source_url: str, retrieved_at: datetime) -> None:
    raw_type = data.get("ioc_type", "domain")
    raw_value = str(data.get("ioc", data.get("value", "")))
    ioc_type = raw_type.lower()
    value = normalize_ioc(ioc_type, raw_value)
    if not value:
        return
    result = await session.execute(
        text("""
            INSERT INTO public_iocs (ioc_type, normalized_value, first_seen, last_seen)
            VALUES (:t, :v, :fs, :ls)
            ON CONFLICT ON CONSTRAINT uq_public_iocs_type_value DO UPDATE SET last_seen = EXCLUDED.last_seen
            RETURNING id
        """),
        {"t": ioc_type, "v": value, "fs": retrieved_at, "ls": retrieved_at},
    )
    ioc_id = result.scalar_one_or_none()
    if ioc_id:
        await session.execute(
            text("""
                INSERT INTO ioc_sightings (ioc_id, source, source_url, retrieved_at, confidence)
                VALUES (:iid, :src_name, :src, :ret, :conf)
            """),
            {
                "iid": ioc_id,
                "src_name": data.get("reporter", ""),
                "src": source_url,
                "ret": retrieved_at,
                "conf": float(data.get("confidence_level", 50)) / 100,
            },
        )


async def _write_phishing_url(session, data: dict, source_url: str, retrieved_at: datetime) -> None:
    raw_url = data.get("url", "")
    if not raw_url:
        return
    normalized = normalize_ioc("url", raw_url)
    await session.execute(
        text("""
            INSERT INTO phishing_urls (url, normalized_url, source, source_url, retrieved_at)
            VALUES (:url, :norm, :src_name, :src, :ret)
        """),
        {
            "url": raw_url,
            "norm": normalized,
            "src_name": data.get("source", ""),
            "src": source_url,
            "ret": retrieved_at,
        },
    )


async def _write_ransomware_post(
    session, data: dict, source_url: str, retrieved_at: datetime
) -> None:
    await session.execute(
        text("""
            INSERT INTO ransomware_posts
              (group_name, victim_name, victim_sector, published_at, source_url, retrieved_at)
            VALUES (:grp, :victim, :sector, :pub, :src, :ret)
        """),
        {
            "grp": data.get("group_name", ""),
            "victim": data.get("victim", data.get("post_title", "")),
            "sector": data.get("activity", ""),
            "pub": data.get("published", None),
            "src": source_url,
            "ret": retrieved_at,
        },
    )


async def _write_attack_technique(
    session, data: dict, source_url: str, retrieved_at: datetime
) -> None:
    tid = data.get("external_references", [{}])[0].get("external_id", "")
    if not tid or not tid.startswith("T"):
        return
    name = data.get("name", "")
    desc = data.get("description", "")
    tactics = [p.get("phase_name") for p in data.get("kill_chain_phases", [])]
    await session.execute(
        text("""
            INSERT INTO attack_techniques (technique_id, name, description, tactics, source_url, retrieved_at)
            VALUES (:tid, :name, :desc, CAST(:tactics AS jsonb), :src, :ret)
            ON CONFLICT (technique_id) DO UPDATE SET
              name = EXCLUDED.name, description = EXCLUDED.description,
              tactics = EXCLUDED.tactics, retrieved_at = EXCLUDED.retrieved_at
        """),
        {
            "tid": tid,
            "name": name,
            "desc": desc,
            "tactics": json.dumps(tactics),
            "src": source_url,
            "ret": retrieved_at,
        },
    )


_WRITERS = {
    "vulnerability": _write_vulnerability,
    "kev_entry": _write_kev_entry,
    "ioc": _write_ioc,
    "phishing_url": _write_phishing_url,
    "ransomware_post": _write_ransomware_post,
    "attack_technique": _write_attack_technique,
    "epss_score": lambda *_: None,  # handled separately via upsert
    "lookalike_domain": lambda *_: None,  # TODO step 4
}


async def process_message(msg_id: str, fields: dict) -> None:
    obs_type = fields.get("type", "")
    source = fields.get("source", "")
    source_url = fields.get("source_url", "")
    retrieved_at = datetime.fromisoformat(fields.get("retrieved_at", datetime.now(UTC).isoformat()))
    data = json.loads(fields.get("data", "{}"))

    value_key = str(
        data.get("id") or data.get("ioc") or data.get("url") or data.get("cveID") or msg_id
    )
    event_id = make_event_id(source, obs_type, value_key)

    async with AsyncSessionLocal() as session:
        is_new = await mark_processed(session, event_id)
        if not is_new:
            return  # duplicate

        writer = _WRITERS.get(obs_type)
        if writer:
            await writer(session, data, source_url, retrieved_at)
        await session.commit()


async def consume_batch(count: int = 100) -> int:
    """Read up to `count` messages from raw-observations and process them. Returns processed count."""
    r = _redis()
    messages = r.xread({STREAM: "0-0"}, count=count, block=100)
    processed = 0
    for _stream, entries in messages or []:
        for msg_id, fields in entries:
            fail_key = f"{_FAIL_KEY}:{msg_id}"
            failures = int(r.hget(fail_key, "count") or 0)
            if failures >= MAX_RETRIES:
                r.xadd(DEAD_STREAM, {**fields, "original_id": msg_id, "failures": failures})
                r.delete(fail_key)
                r.xdel(STREAM, msg_id)
                continue
            try:
                await process_message(msg_id, fields)
                r.xdel(STREAM, msg_id)
                processed += 1
            except Exception as exc:
                r.hset(fail_key, "count", failures + 1)
                log.warning(
                    "Failed to process %s (%d/%d): %s", msg_id, failures + 1, MAX_RETRIES, exc
                )
    return processed
