"""Exposure analysis: runs compute_asset_score for every tenant asset.

Returns the same numbers as the continuous pipeline — same function, same DB —
so the "consistency test" is structural: we call compute_asset_score, we don't
reimplement it.
"""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.scoring.compute import compute_asset_score
from app.scoring.formulas import level_from_score, r_tenant, tenant_effective_level

log = logging.getLogger(__name__)

# Domain classification: each asset contributes to 'infrastructure' by default.
# Extend here when other domain types are added.
_DOMAIN_FOR_REACHABILITY = {
    "internet_facing": "infrastructure",
    "internal": "infrastructure",
    "air_gapped": "infrastructure",
}


async def run_exposure(session: AsyncSession, tenant_id: str) -> dict:
    """Full exposure analysis for a tenant.

    Returns a dict ready to be stored as the job result.  Every finding's
    `why.sources` is validated non-empty here; a missing source raises so
    the job fails rather than silently returning incomplete data.
    """
    rows = await session.execute(
        text("""
            SELECT a.id, a.name, a.reachability, a.criticality
            FROM assets a
            WHERE a.tenant_id = :tid::uuid
            ORDER BY a.name
        """),
        {"tid": tenant_id},
    )
    assets = rows.mappings().all()

    results = []
    domain_scores: dict[str, float] = {}

    for asset in assets:
        aid = str(asset["id"])
        try:
            computed = await compute_asset_score(session, tenant_id, aid)
        except Exception:
            log.exception("compute_asset_score failed for asset %s", aid)
            continue

        # Validate every finding has at least one source
        for why in computed.get("why", []):
            srcs = why.get("sources", [])
            if not srcs:
                raise ValueError(
                    f"Finding for asset {aid} has no sources — intel without provenance rejected"
                )

        domain = _DOMAIN_FOR_REACHABILITY.get(asset["reachability"] or "internal", "infrastructure")
        domain_scores[domain] = max(domain_scores.get(domain, 0.0), computed["score"])

        results.append(
            {
                "id": aid,
                "name": asset["name"],
                "reachability": asset["reachability"],
                "criticality": asset["criticality"],
                "score": computed["score"],
                "level": computed["level"],
                "findings": computed.get("why", []),
            }
        )

    # Sort assets by score descending (highest risk first)
    results.sort(key=lambda a: a["score"], reverse=True)

    tenant_score = r_tenant(domain_scores)
    tenant_level = level_from_score(tenant_score)
    effective = tenant_effective_level([a["level"] for a in results])

    return {
        "tenant_id": tenant_id,
        "tenant_score": round(tenant_score, 4),
        "tenant_level": tenant_level,
        "tenant_effective_level": effective,
        "domain_scores": {k: round(v, 4) for k, v in domain_scores.items()},
        "total_assets": len(results),
        "assets": results,
    }
