"""Quick Report — per-tenant Threat Intel Daily Bulletin.

GET /reports/quick   returns CVEs, campaigns and tenant exposure data
                     for rendering the threat intelligence daily bulletin.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session
from app.db.session import AsyncSession, get_session

router = APIRouter(tags=["reports"])


def _redis():
    from app.workers.celery_app import celery

    return celery.backend.client


@router.get("/reports/quick")
async def quick_report(
    tenant_id_param: str | None = Query(None, alias="tenant_id"),
    deps=Depends(get_tenant_session),
    session: AsyncSession = Depends(get_session),
):
    """Return all data needed for the Threat Intel Daily Bulletin for a tenant."""
    _, user = deps
    tid = tenant_id_param if (user.is_super_admin and tenant_id_param) else user.effective_tenant_id

    # Tenant info
    if tid:
        t_row = await session.execute(
            text("SELECT id::text, name FROM tenants WHERE id = :id"), {"id": tid}
        )
        tenant = dict(t_row.mappings().one_or_none() or {})
    else:
        tenant = {"id": None, "name": "Global View"}

    # Critical CVEs: KEV entries or EPSS > 0.6
    cve_rows = await session.execute(
        text("""
        SELECT
            v.cve_id,
            v.cvss_base_score,
            v.source_url,
            round(e.score::numeric, 2) AS epss,
            (k.cve_id IS NOT NULL) AS in_kev,
            k.known_ransomware_campaign_use,
            k.date_added AS kev_date_added
        FROM vulnerabilities v
        LEFT JOIN epss_scores e ON e.cve_id = v.cve_id
        LEFT JOIN kev_entries k ON k.cve_id = v.cve_id
        WHERE k.cve_id IS NOT NULL OR e.score > 0.6
        ORDER BY
            (k.cve_id IS NOT NULL) DESC,
            e.score DESC NULLS LAST,
            v.cvss_base_score DESC NULLS LAST
        LIMIT 8
    """)
    )
    cves = [dict(r) for r in cve_rows.mappings()]

    # Active ransomware campaigns (last 21 days)
    camp_rows = await session.execute(
        text("""
        SELECT
            group_name,
            count(*) AS observations,
            max(retrieved_at) AS last_seen
        FROM ransomware_posts
        WHERE retrieved_at >= now() - interval '21 days'
          AND group_name IS NOT NULL
        GROUP BY group_name
        HAVING count(*) >= 3
        ORDER BY observations DESC
        LIMIT 6
    """)
    )
    campaigns = [dict(r) for r in camp_rows.mappings()]

    # Tenant exposure from Redis
    exposure = None
    if tid:
        redis = _redis()
        raw = redis.get(f"exposure:last:{tid}")
        if raw:
            job = json.loads(raw)
            exposure = job.get("result")

    # IOC matches for the tenant (last 7 days) — only if tenant set
    ioc_matches: list[dict] = []
    if tid:
        await session.execute(
            text("SELECT set_config('app.current_tenant_id', :tid, true)"), {"tid": str(tid)}
        )
        ioc_rows = await session.execute(
            text("""
            SELECT f.id, f.level, f.sources, f.created_at, a.name AS asset_name
            FROM findings f
            JOIN assets a ON a.id = f.asset_id
            WHERE f.finding_type = 'ioc'
              AND f.created_at >= now() - interval '7 days'
            ORDER BY f.created_at DESC
            LIMIT 5
        """)
        )
        ioc_matches = [dict(r) for r in ioc_rows.mappings()]

    return {
        "tenant": tenant,
        "generated_at": datetime.now(UTC).isoformat(),
        "cves": cves,
        "campaigns": campaigns,
        "exposure": exposure,
        "ioc_matches": ioc_matches,
    }
