"""Assets CRUD — per-tenant, RLS enforced at DB level."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text

from app.core.rbac import get_tenant_session, require_tenant_roles
from app.db.session import AsyncSession, get_session
from app.schemas.asset import AssetCreate, AssetRead, AssetUpdate

router = APIRouter(prefix="/assets", tags=["assets"])

# Analyst and above can write; Viewer is read-only
_write_roles = require_tenant_roles("super_admin", "tenant_admin", "analyst")
_read_roles = require_tenant_roles("super_admin", "tenant_admin", "analyst", "viewer", "api_user")


@router.get("", response_model=list[AssetRead])
async def list_assets(
    deps=Depends(get_tenant_session),
):
    session, user = deps
    rows = await session.execute(text("SELECT * FROM assets ORDER BY created_at DESC"))
    return rows.mappings().all()


@router.post("", response_model=AssetRead, status_code=status.HTTP_201_CREATED)
async def create_asset(
    body: AssetCreate,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    if not user.has_role("super_admin", "tenant_admin", "analyst", "api_user"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    result = await session.execute(
        text(
            "INSERT INTO assets (tenant_id, name, hostname, ip_address, reachability, criticality) "
            "VALUES (:tid::uuid, :name, :hostname, :ip, :reach, :crit) RETURNING *"
        ),
        {
            "tid": user.effective_tenant_id,
            "name": body.name,
            "hostname": body.hostname,
            "ip": body.ip_address,
            "reach": body.reachability,
            "crit": body.criticality,
        },
    )
    await session.commit()
    return result.mappings().one()


@router.get("/{asset_id}", response_model=AssetRead)
async def get_asset(
    asset_id: uuid.UUID,
    deps=Depends(get_tenant_session),
):
    session, _user = deps
    row = await session.execute(
        text("SELECT * FROM assets WHERE id = :id"), {"id": asset_id}
    )
    obj = row.mappings().one_or_none()
    if obj is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    return obj


@router.patch("/{asset_id}", response_model=AssetRead)
async def update_asset(
    asset_id: uuid.UUID,
    body: AssetUpdate,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    if not user.has_role("super_admin", "tenant_admin", "analyst"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=422, detail="No fields to update")
    sets = ", ".join(f"{k} = :{k}" for k in updates)
    updates["id"] = asset_id
    result = await session.execute(
        text(f"UPDATE assets SET {sets} WHERE id = :id RETURNING *"), updates
    )
    await session.commit()
    obj = result.mappings().one_or_none()
    if obj is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    return obj


@router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_asset(
    asset_id: uuid.UUID,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    if not user.has_role("super_admin", "tenant_admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    await session.execute(text("DELETE FROM assets WHERE id = :id"), {"id": asset_id})
    await session.commit()
