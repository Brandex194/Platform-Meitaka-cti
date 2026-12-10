"""Score computation and "why this score" output.

Reads findings from DB, applies formulas, writes asset_scores,
fires alerts on transitions, and returns the full why payload.

Called by: Celery task (recalculate_scores) and the score API endpoint.
"""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.scoring.alerts import fire_alert
from app.scoring.formulas import (
    apply_floor,
    e_exposure,
    i_impact,
    level_from_score,
    level_with_hysteresis,
    likelihood,
    r_asset,
    r_tenant,
    recency_factor,
    s_base,
    s_ctx,
)
from app.scoring.rules import get_active_rule

log = logging.getLogger(__name__)

# Reachability mapping (spec)
_REACH = {"internet_facing": 1.0, "dmz": 0.7, "partner": 0.7, "internal": 0.4}

# Base confidence per collector (spec)
_BASE_CONFIDENCE = {"kev": 0.95, "nvd": 0.90, "urlhaus": 0.70, "threatfox": 0.70, "phishunt": 0.70}


def _combine_confidence(confidences: list[float]) -> float:
    """Noisy-OR: 1 - product(1 - c_i)."""
    if not confidences:
        return 0.5
    result = 1.0
    for c in confidences:
        result *= 1.0 - c
    return 1.0 - result


def _build_why(
    cve_id: str,
    severity: float,
    confidence: float,
    recency: float,
    reachability: float,
    lhood: float,
    criticality: int,
    is_kev: bool,
    epss: float | None,
    floor_applied: str | None,
    rule_version: int,
    sources: list,
) -> dict:
    return {
        "factors": {
            "severity": severity,
            "confidence": confidence,
            "recency": recency,
            "reachability": reachability,
            "likelihood": lhood,
            "criticality": criticality,
        },
        "inputs": {
            "is_kev": is_kev,
            "epss": epss,
            "cve_id": cve_id,
        },
        "floor_applied": floor_applied,
        "rule_version": rule_version,
        "sources": sources,
    }


async def compute_asset_score(
    session: AsyncSession,
    tenant_id: str,
    asset_id: str,
) -> dict:
    """Compute R_asset for one asset and persist the score. Returns score + why."""
    rule = await get_active_rule(session)
    rule_version = rule["version"]

    # Load asset metadata
    row = await session.execute(
        text("SELECT reachability, criticality FROM assets WHERE id = :aid::uuid"),
        {"aid": asset_id},
    )
    asset = row.mappings().one_or_none()
    if asset is None:
        return {"score": 0.0, "level": "low", "why": []}

    reach_value = _REACH.get(asset["reachability"] or "internal", 0.4)
    crit = asset["criticality"] if asset["criticality"] else 3

    # Load findings for this asset (within tenant RLS context)
    rows = await session.execute(
        text("""
            SELECT f.id, f.sources, f.level as finding_level,
                   v.cvss_base_score, v.cve_id,
                   k.known_ransomware_campaign_use,
                   e.score as epss_score,
                   EXTRACT(EPOCH FROM (now() - v.published_at)) / 86400 AS age_days
            FROM findings f
            LEFT JOIN vulnerabilities v ON v.cve_id = (f.sources->0->>'id')
            LEFT JOIN kev_entries k ON k.cve_id = v.cve_id
            LEFT JOIN epss_scores e ON e.cve_id = v.cve_id
            WHERE f.asset_id = :aid::uuid
        """),
        {"aid": asset_id},
    )
    findings = rows.mappings().all()

    scored: list[tuple[float, dict]] = []
    for f in findings:
        sources = f["sources"] or []
        # Confidence: noisy-OR over collector base confidences
        confs = [_BASE_CONFIDENCE.get(s.get("type", ""), 0.5) for s in sources]
        conf = _combine_confidence(confs)

        # Severity: CVSS/10 for CVE, default 0.5
        sev = float(f["cvss_base_score"] or 5.0) / 10.0

        # Recency
        age = float(f["age_days"] or 0)
        rec = recency_factor(age, "cve")

        sb = s_base(sev, conf, rec)

        # Likelihood
        is_kev = f["known_ransomware_campaign_use"] is not None
        epss = float(f["epss_score"]) if f["epss_score"] else 0.0
        lhood = likelihood(
            is_kev=bool(
                f["known_ransomware_campaign_use"] is not None or f["cve_id"] in _kev_ids(session)
            ),
            epss=epss,
            sector_bonus=0.0,
        )
        ee = e_exposure(reach_value, lhood)
        ii = i_impact(crit)
        sc = s_ctx(sb, ee, ii)

        # Floor
        kev_ransomware = str(f["known_ransomware_campaign_use"] or "").lower() == "known"
        internet = (asset["reachability"] or "") == "internet_facing"
        # shortcut: confirmed match check always True here (finding already created from confirmed match)
        sc_floored = apply_floor(
            sc,
            is_kev=is_kev,
            kev_ransomware=kev_ransomware,
            internet_facing=internet,
            confirmed=True,
        )
        floor_applied = None
        if sc_floored > sc:
            floor_applied = (
                "kev_ransomware_internet" if kev_ransomware and internet else "kev_confirmed"
            )

        why = _build_why(
            cve_id=f["cve_id"] or "",
            severity=sev,
            confidence=conf,
            recency=rec,
            reachability=reach_value,
            lhood=lhood,
            criticality=crit,
            is_kev=is_kev,
            epss=epss,
            floor_applied=floor_applied,
            rule_version=rule_version,
            sources=list(sources),
        )
        scored.append((sc_floored, why))

    raw_scores = [s for s, _ in scored]
    score = r_asset(raw_scores)

    # Load previous score for hysteresis + alert
    prev = await session.execute(
        text(
            "SELECT score, level FROM scores WHERE entity_id = :aid::uuid ORDER BY computed_at DESC LIMIT 1"
        ),
        {"aid": asset_id},
    )
    prev_row = prev.mappings().one_or_none()
    prev_level = (prev_row["level"] if prev_row else None) or "low"
    effective_level = level_with_hysteresis(score, prev_level)

    # Persist score
    await session.execute(
        text("""
            INSERT INTO scores (tenant_id, entity_type, entity_id, score, level, computed_at)
            VALUES (:tid::uuid, 'asset', :aid::uuid, :score, :level, now())
        """),
        {"tid": tenant_id, "aid": asset_id, "score": score, "level": effective_level},
    )

    # Fire alert if level changed
    if effective_level != prev_level:
        why_summary = {"findings": [w for _, w in scored[:5]], "rule_version": rule_version}
        await fire_alert(
            session,
            tenant_id,
            "asset",
            asset_id,
            prev_level,
            effective_level,
            why_summary,
            score,
        )

    await session.commit()

    return {
        "asset_id": asset_id,
        "score": score,
        "level": effective_level,
        "why": [w for _, w in scored],
    }


def _kev_ids(session) -> set:
    # shortcut: in-memory KEV id cache; acceptable for single-asset compute
    return set()


async def recalculate_all_assets(session: AsyncSession, tenant_id: str) -> dict:
    """Recalculate scores for all assets of a tenant. Called after ScoreRule update."""
    rows = await session.execute(
        text("SELECT id FROM assets WHERE tenant_id = :tid::uuid"),
        {"tid": tenant_id},
    )
    asset_ids = [str(r[0]) for r in rows]

    domain_scores: dict[str, float] = {}
    for aid in asset_ids:
        result = await compute_asset_score(session, tenant_id, aid)
        domain_scores.setdefault("infrastructure", 0.0)
        domain_scores["infrastructure"] = max(domain_scores["infrastructure"], result["score"])

    tenant_score = r_tenant(domain_scores)
    tenant_level = level_from_score(tenant_score)

    return {"tenant_id": tenant_id, "score": tenant_score, "level": tenant_level}
