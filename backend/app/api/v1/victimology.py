"""Victimology — targeted sectors, regions and victims from ransomware intel."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["victimology"])


@router.get("/victimology/sectors")
async def sectors(deps=Depends(get_tenant_session)):
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT
                victim_sector                   AS sector,
                count(*)                        AS count,
                count(DISTINCT group_name)      AS groups,
                max(published_at)               AS latest
            FROM ransomware_posts
            WHERE victim_sector IS NOT NULL
            GROUP BY victim_sector
            ORDER BY count DESC
            LIMIT 30
        """)
    )
    return [dict(r) for r in rows.mappings()]


@router.get("/victimology/victims")
async def victims(
    limit: int = Query(100, ge=1, le=500),
    sector: str | None = Query(None),
    group: str | None = Query(None),
    deps=Depends(get_tenant_session),
):
    session, _ = deps
    filters = []
    params: dict = {"limit": limit}
    if sector:
        filters.append("victim_sector ILIKE :sector")
        params["sector"] = f"%{sector}%"
    if group:
        filters.append("group_name ILIKE :group")
        params["group"] = f"%{group}%"
    where = ("WHERE " + " AND ".join(filters)) if filters else ""
    rows = await session.execute(
        text(f"""
            SELECT victim_name, victim_sector, group_name, published_at, source_url
            FROM ransomware_posts
            {where}
            ORDER BY published_at DESC
            LIMIT :limit
        """),
        params,
    )
    return [dict(r) for r in rows.mappings()]


@router.get("/victimology/groups")
async def groups_by_sector(deps=Depends(get_tenant_session)):
    """Matrix: which ransomware group hits which sectors."""
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT group_name, victim_sector, count(*) AS count
            FROM ransomware_posts
            WHERE group_name IS NOT NULL AND victim_sector IS NOT NULL
            GROUP BY group_name, victim_sector
            ORDER BY count DESC
            LIMIT 200
        """)
    )
    return [dict(r) for r in rows.mappings()]
