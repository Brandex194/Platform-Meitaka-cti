from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["actors"])


@router.get("/actors")
async def list_actors(
    limit: int = Query(100, ge=1, le=500),
    deps=Depends(get_tenant_session),
):
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT
                group_name AS name,
                count(*) AS victim_count,
                array_agg(DISTINCT victim_sector) FILTER (WHERE victim_sector IS NOT NULL) AS sectors,
                min(published_at) AS first_seen,
                max(published_at) AS last_seen
            FROM ransomware_posts
            WHERE group_name IS NOT NULL
            GROUP BY group_name
            ORDER BY victim_count DESC
            LIMIT :limit
        """),
        {"limit": limit},
    )
    return [dict(r) for r in rows.mappings()]
