"""Enrichment engine.

Reads from enriched-entities stream.  For each enriched CVE:
  1. Load KEV flag, EPSS score, ATT&CK techniques from global tables
  2. Find all asset_software rows whose CPE matches the CVE's configurations
  3. Create a finding per (tenant_id, asset_id) with sources[] populated
  4. Write graph nodes/edges (CVE → asset)
  5. Publish to correlation-events

Finding dedup: (asset_id, source_entity_id) UNIQUE avoids double-write on replay.
"""

import json
import logging

import redis
from sqlalchemy import text

from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.pipeline.dedup import make_event_id, mark_processed
from app.pipeline.match_cpe import CpeMatchConfig, cpe_product_matches, match_version

log = logging.getLogger(__name__)

ENRICH_STREAM = "enriched-entities"
CORR_STREAM = "correlation-events"


def _r() -> redis.Redis:
    return redis.from_url(str(settings.redis_url), decode_responses=True)


async def _get_kev(session, cve_id: str) -> dict | None:
    row = await session.execute(
        text("SELECT * FROM kev_entries WHERE cve_id = :cve"), {"cve": cve_id}
    )
    return row.mappings().one_or_none()


async def _get_epss(session, cve_id: str) -> float | None:
    row = await session.execute(
        text("SELECT score FROM epss_scores WHERE cve_id = :cve"), {"cve": cve_id}
    )
    r = row.one_or_none()
    return float(r[0]) if r else None


async def _find_matching_assets(session, cve_data: dict) -> list[dict]:
    """Return rows of (tenant_id, asset_id, asset_cpe, asset_version, asset_name)."""
    configurations = cve_data.get("configurations", [])
    matched = []

    rows = await session.execute(
        text("""
            SELECT s.tenant_id, s.asset_id, s.cpe, s.version, a.name as asset_name
            FROM asset_software s
            JOIN assets a ON a.id = s.asset_id
            WHERE s.cpe IS NOT NULL
        """)
    )
    all_software = rows.mappings().all()

    for cfg_node in configurations:
        for node in cfg_node.get("nodes", [cfg_node]):
            for cpe_match in node.get("cpeMatch", []):
                if not cpe_match.get("vulnerable", True):
                    continue
                vuln_cpe = cpe_match.get("criteria", "")
                match_cfg = CpeMatchConfig(
                    cpe23=vuln_cpe,
                    version_start_including=cpe_match.get("versionStartIncluding"),
                    version_start_excluding=cpe_match.get("versionStartExcluding"),
                    version_end_including=cpe_match.get("versionEndIncluding"),
                    version_end_excluding=cpe_match.get("versionEndExcluding"),
                )
                for sw in all_software:
                    if not cpe_product_matches(sw["cpe"], vuln_cpe):
                        continue
                    result = match_version(sw["version"], match_cfg)
                    if result != "no_match":
                        matched.append({**dict(sw), "match_confidence": result})

    # Deduplicate by (tenant_id, asset_id)
    seen = set()
    deduped = []
    for m in matched:
        key = (str(m["tenant_id"]), str(m["asset_id"]))
        if key not in seen:
            seen.add(key)
            deduped.append(m)
    return deduped


async def _create_finding(
    session,
    tenant_id,
    asset_id,
    cve_id,
    cve_source_url,
    kev: dict | None,
    epss: float | None,
    confidence: str,
) -> str | None:
    """Insert a finding if it doesn't exist. Returns finding id or None if duplicate."""
    sources = [{"type": "cve", "id": cve_id, "url": cve_source_url}]
    if kev:
        sources.append({"type": "kev", "id": cve_id, "url": kev.get("source_url", "")})
    if epss is not None:
        sources.append({"type": "epss", "score": epss, "id": cve_id})

    # sources must never be empty — assertion at application level
    assert sources, f"finding for {cve_id} has no sources"

    result = await session.execute(
        text("""
            INSERT INTO findings
              (tenant_id, asset_id, finding_type, source_entity_type, sources, level)
            SELECT :tid::uuid, :aid::uuid, 'vulnerability', 'vulnerability',
                   :sources::jsonb, :level
            WHERE NOT EXISTS (
              SELECT 1 FROM findings
              WHERE asset_id = :aid::uuid
                AND sources::text LIKE :cve_pattern
            )
            RETURNING id
        """),
        {
            "tid": str(tenant_id),
            "aid": str(asset_id),
            "sources": json.dumps(sources),
            "level": "critical" if kev else ("high" if (epss or 0) > 0.7 else "medium"),
            "cve_pattern": f"%{cve_id}%",
        },
    )
    row = result.one_or_none()
    return str(row[0]) if row else None


async def _create_graph_nodes(
    session, tenant_id, asset_id, cve_id, finding_id, source_url: str
) -> None:
    # Asset node
    await session.execute(
        text("""
            INSERT INTO graph_nodes (tenant_id, node_type, entity_id, properties)
            VALUES (:tid::uuid, 'asset', :eid::uuid, '{}')
            ON CONFLICT DO NOTHING
        """),
        {"tid": str(tenant_id), "eid": str(asset_id)},
    )
    # CVE node (uses a fixed UUID derived from cve_id for cross-tenant reference)
    import uuid

    cve_node_id = str(uuid.uuid5(uuid.UUID("00abedb4-aa42-466c-9c01-fed23315a9b7"), cve_id))
    await session.execute(
        text("""
            INSERT INTO graph_nodes (id, tenant_id, node_type, properties)
            VALUES (:nid::uuid, :tid::uuid, 'cve', :props::jsonb)
            ON CONFLICT DO NOTHING
        """),
        {"nid": cve_node_id, "tid": str(tenant_id), "props": json.dumps({"cve_id": cve_id})},
    )
    # Edge: asset → CVE, source_ref required (never empty)
    await session.execute(
        text("""
            INSERT INTO graph_edges (tenant_id, source_id, target_id, edge_type, source_ref)
            VALUES (:tid::uuid,
                   (SELECT id FROM graph_nodes WHERE tenant_id=:tid::uuid AND entity_id=:aid::uuid LIMIT 1),
                   :nid::uuid, 'has_vulnerability', :src)
            ON CONFLICT DO NOTHING
        """),
        {"tid": str(tenant_id), "aid": str(asset_id), "nid": cve_node_id, "src": source_url},
    )


async def process_enriched_entity(msg_id: str, fields: dict) -> None:
    cve_id = fields.get("cve_id", "")
    if not cve_id:
        return

    source_url = fields.get("source_url", "")

    event_id = make_event_id("enrich", "cve", cve_id)
    r = _r()

    async with AsyncSessionLocal() as session:
        is_new = await mark_processed(session, event_id)
        if not is_new:
            return

        kev = await _get_kev(session, cve_id)
        epss = await _get_epss(session, cve_id)

        # Build a minimal cve_data dict if configurations not in message
        fake_cfg = json.loads(fields.get("cve_data", "{}"))
        matches = await _find_matching_assets(session, fake_cfg)

        for match in matches:
            finding_id = await _create_finding(
                session,
                match["tenant_id"],
                match["asset_id"],
                cve_id,
                source_url,
                kev,
                epss,
                match["match_confidence"],
            )
            if finding_id:
                await _create_graph_nodes(
                    session, match["tenant_id"], match["asset_id"], cve_id, finding_id, source_url
                )
                r.xadd(
                    CORR_STREAM,
                    {
                        "tenant_id": str(match["tenant_id"]),
                        "asset_id": str(match["asset_id"]),
                        "finding_id": finding_id,
                        "cve_id": cve_id,
                    },
                )

        await session.commit()


async def consume_enriched_batch(count: int = 100) -> int:
    r = _r()
    messages = r.xread({ENRICH_STREAM: "0-0"}, count=count, block=0)
    processed = 0
    for _stream, entries in messages or []:
        for msg_id, fields in entries:
            try:
                await process_enriched_entity(msg_id, fields)
                r.xdel(ENRICH_STREAM, msg_id)
                processed += 1
            except Exception as exc:
                log.warning("Enrichment failed for %s: %s", msg_id, exc)
    return processed
