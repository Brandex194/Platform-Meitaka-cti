"""IOC Sightings — public threat intelligence sighting log."""

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["sightings"])

IocType = Literal["ip", "domain", "hash", "url", "email", "file"]


@router.get("/sightings")
async def list_sightings(
    limit: int = Query(100, ge=1, le=500),
    ioc_type: IocType | None = Query(None),
    deps=Depends(get_tenant_session),
):
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT
                s.id,
                p.ioc_type,
                p.normalized_value  AS value,
                s.source,
                s.confidence,
                s.retrieved_at,
                p.first_seen,
                p.last_seen
            FROM ioc_sightings s
            JOIN public_iocs p ON p.id = s.ioc_id
            WHERE (:ioc_type IS NULL OR p.ioc_type = :ioc_type)
            ORDER BY s.retrieved_at DESC
            LIMIT :limit
        """),
        {"limit": limit, "ioc_type": ioc_type},
    )
    return [dict(r) for r in rows.mappings()]


@router.get("/sightings/stats")
async def sightings_stats(deps=Depends(get_tenant_session)):
    session, _ = deps
    row = await session.execute(
        text("""
            SELECT
                count(*)                            AS total,
                count(DISTINCT s.source)            AS sources,
                count(DISTINCT p.ioc_type)          AS ioc_types,
                count(*) FILTER (WHERE s.retrieved_at >= now() - interval '24 hours') AS last_24h,
                count(*) FILTER (WHERE s.retrieved_at >= now() - interval '7 days')   AS last_7d
            FROM ioc_sightings s
            JOIN public_iocs p ON p.id = s.ioc_id
        """)
    )
    return dict(row.mappings().one())
