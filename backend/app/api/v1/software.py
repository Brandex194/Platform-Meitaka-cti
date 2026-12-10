"""Asset software management + CPE dictionary search.

No free-text → CPE auto-mapping: the user must pick from NVD's dictionary.
"""

import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text

from app.core.rbac import get_tenant_session
from app.schemas.software import AssetSoftwareCreate, AssetSoftwareRead, CpeSuggestion

router = APIRouter(tags=["software"])

_NVD_CPE = "https://services.nvd.nist.gov/rest/json/cpes/2.0"


@router.get("/cpe-search", response_model=list[CpeSuggestion])
async def cpe_search(
    q: str = Query(..., min_length=2),
    deps=Depends(get_tenant_session),
):
    """Search the NVD CPE dictionary. Returns up to 20 suggestions."""
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(_NVD_CPE, params={"keywordSearch": q, "resultsPerPage": 20})
    if resp.status_code != 200:
        raise HTTPException(502, "NVD CPE API unavailable")
    items = resp.json().get("products", [])
    return [
        CpeSuggestion(
            cpe23=p["cpe"]["cpeName"],
            title=p["cpe"].get("titles", [{}])[0].get("title", p["cpe"]["cpeName"]),
        )
        for p in items
    ]


@router.get("/assets/{asset_id}/software", response_model=list[AssetSoftwareRead])
async def list_software(
    asset_id: uuid.UUID,
    deps=Depends(get_tenant_session),
):
    session, _user = deps
    rows = await session.execute(
        text("SELECT * FROM asset_software WHERE asset_id = :aid"), {"aid": asset_id}
    )
    return rows.mappings().all()


@router.post("/assets/{asset_id}/software", response_model=AssetSoftwareRead, status_code=201)
async def add_software(
    asset_id: uuid.UUID,
    body: AssetSoftwareCreate,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    if not user.has_role("super_admin", "tenant_admin", "analyst", "api_user"):
        raise HTTPException(403, "Insufficient permissions")

    result = await session.execute(
        text("""
            INSERT INTO asset_software (tenant_id, asset_id, cpe, version, software_name)
            VALUES (:tid::uuid, :aid::uuid, :cpe, :ver, :name) RETURNING *
        """),
        {
            "tid": user.effective_tenant_id,
            "aid": asset_id,
            "cpe": body.cpe,
            "ver": body.version,
            "name": body.software_name,
        },
    )
    await session.commit()
    return result.mappings().one()


@router.delete("/assets/{asset_id}/software/{sw_id}", status_code=204)
async def remove_software(
    asset_id: uuid.UUID,
    sw_id: uuid.UUID,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    if not user.has_role("super_admin", "tenant_admin"):
        raise HTTPException(403, "Insufficient permissions")
    await session.execute(
        text("DELETE FROM asset_software WHERE id = :id AND asset_id = :aid"),
        {"id": sw_id, "aid": asset_id},
    )
    await session.commit()
