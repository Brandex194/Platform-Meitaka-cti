"""Dashboard summary endpoint — four blocks in one call.

Active campaign: malware family or ransomware group with ≥ CAMPAIGN_MIN_OBS
observations in the last CAMPAIGN_DAYS days. Both values are configurable.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["dashboard"])

CAMPAIGN_MIN_OBS: int = 5
CAMPAIGN_DAYS: int = 14


@router.get("/dashboard/summary")
async def dashboard_summary(
    campaign_min_obs: int = Query(CAMPAIGN_MIN_OBS, ge=1),
    campaign_days: int = Query(CAMPAIGN_DAYS, ge=1),
    deps=Depends(get_tenant_session),
):
    session, user = deps

    active_campaigns = await _active_campaigns(session, campaign_min_obs, campaign_days)
    critical_cves = await _critical_cves(session)
    risk_clients = await _risk_clients(session, user.effective_tenant_id)
    ioc_matches = await _ioc_matches(session)

    return {
        "active_campaigns": active_campaigns,
        "critical_cves": critical_cves,
        "risk_clients": risk_clients,
        "ioc_matches": ioc_matches,
    }


async def _active_campaigns(session, min_obs: int, days: int) -> list[dict]:
    rows = await session.execute(
        text("""
            SELECT
                group_name AS family,
                'ransomware_live' AS origin,
                count(*) AS observations,
                max(retrieved_at) AS last_seen
            FROM ransomware_posts
            WHERE retrieved_at >= now() - make_interval(days => :days)
              AND group_name IS NOT NULL
            GROUP BY group_name
            HAVING count(*) >= :min_obs
            ORDER BY observations DESC
            LIMIT 20
        """),
        {"days": days, "min_obs": min_obs},
    )
    return [dict(r) for r in rows.mappings()]


async def _critical_cves(session) -> list[dict]:
    """CVEs in KEV OR EPSS > 0.7 — ordered by EPSS desc."""
    rows = await session.execute(
        text("""
            SELECT
                v.cve_id,
                v.cvss_base_score,
                v.source_url,
                v.retrieved_at,
                e.score AS epss,
                (k.cve_id IS NOT NULL) AS in_kev,
                k.known_ransomware_campaign_use
            FROM vulnerabilities v
            LEFT JOIN epss_scores e ON e.cve_id = v.cve_id
            LEFT JOIN kev_entries k ON k.cve_id = v.cve_id
            WHERE k.cve_id IS NOT NULL OR e.score > 0.7
            ORDER BY e.score DESC NULLS LAST, v.cvss_base_score DESC NULLS LAST
            LIMIT 25
        """)
    )
    return [dict(r) for r in rows.mappings()]


async def _risk_clients(session, tenant_id: str | None) -> list[dict]:
    """Assets ordered by effective level (critical first). RLS ensures tenant isolation."""
    rows = await session.execute(
        text("""
            SELECT
                a.id,
                a.name,
                a.reachability,
                a.criticality,
                s.score,
                s.level,
                s.computed_at
            FROM assets a
            LEFT JOIN LATERAL (
                SELECT score, level, computed_at
                FROM scores
                WHERE entity_id = a.id AND entity_type = 'asset'
                ORDER BY computed_at DESC
                LIMIT 1
            ) s ON true
            ORDER BY
                CASE s.level
                    WHEN 'critical' THEN 0
                    WHEN 'high' THEN 1
                    WHEN 'medium' THEN 2
                    ELSE 3
                END,
                s.score DESC NULLS LAST
            LIMIT 20
        """)
    )
    return [dict(r) for r in rows.mappings()]


async def _ioc_matches(session) -> list[dict]:
    """Recent IOC correlation findings — last 7 days."""
    rows = await session.execute(
        text("""
            SELECT
                f.id,
                f.asset_id,
                a.name AS asset_name,
                f.sources,
                f.level,
                f.created_at
            FROM findings f
            JOIN assets a ON a.id = f.asset_id
            WHERE f.finding_type = 'ioc'
              AND f.created_at >= now() - interval '7 days'
            ORDER BY f.created_at DESC
            LIMIT 20
        """)
    )
    return [dict(r) for r in rows.mappings()]
