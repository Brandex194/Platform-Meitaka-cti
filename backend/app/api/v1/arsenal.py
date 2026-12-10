"""Arsenal — malware families aggregated from ransomware_posts + ioc_sightings."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["arsenal"])


@router.get("/arsenal/malware")
async def list_malware(
    limit: int = Query(50, ge=1, le=200),
    deps=Depends(get_tenant_session),
):
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT
                group_name AS name,
                count(*)                            AS victim_count,
                array_agg(DISTINCT victim_sector)
                    FILTER (WHERE victim_sector IS NOT NULL) AS sectors,
                min(published_at)                   AS first_seen,
                max(published_at)                   AS last_seen
            FROM ransomware_posts
            WHERE group_name IS NOT NULL
            GROUP BY group_name
            ORDER BY victim_count DESC
            LIMIT :limit
        """),
        {"limit": limit},
    )
    return [dict(r) for r in rows.mappings()]


@router.get("/arsenal/stats")
async def arsenal_stats(deps=Depends(get_tenant_session)):
    session, _ = deps
    row = await session.execute(
        text("""
            SELECT
                count(DISTINCT group_name)      AS families,
                count(*)                        AS total_victims,
                count(DISTINCT victim_sector)   AS sectors_hit,
                max(published_at)               AS latest_post
            FROM ransomware_posts
        """)
    )
    return dict(row.mappings().one())
