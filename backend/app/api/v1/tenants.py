"""Tenant management — Super Admin only."""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, text

from app.core.rbac import require_roles
from app.db.session import AsyncSession, get_session
from app.schemas.tenant import TenantCreate, TenantRead, TenantUpdate

router = APIRouter(prefix="/tenants", tags=["tenants"])

_super_admin = require_roles("super_admin")


@router.get("", response_model=list[TenantRead])
async def list_tenants(
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    rows = await session.execute(text("SELECT * FROM tenants ORDER BY created_at DESC"))
    return rows.mappings().all()


@router.post("", response_model=TenantRead, status_code=status.HTTP_201_CREATED)
async def create_tenant(
    body: TenantCreate,
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    result = await session.execute(
        text(
            "INSERT INTO tenants (name, slug) VALUES (:name, :slug) "
            "RETURNING *"
        ),
        {"name": body.name, "slug": body.slug},
    )
    await session.commit()
    return result.mappings().one()


@router.get("/{tenant_id}", response_model=TenantRead)
async def get_tenant(
    tenant_id: uuid.UUID,
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    row = await session.execute(
        text("SELECT * FROM tenants WHERE id = :id"), {"id": tenant_id}
    )
    obj = row.mappings().one_or_none()
    if obj is None:
        raise HTTPException(status_code=404, detail="Tenant not found")
    return obj


@router.patch("/{tenant_id}", response_model=TenantRead)
async def update_tenant(
    tenant_id: uuid.UUID,
    body: TenantUpdate,
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=422, detail="No fields to update")
    sets = ", ".join(f"{k} = :{k}" for k in updates)
    updates["id"] = tenant_id
    result = await session.execute(
        text(f"UPDATE tenants SET {sets} WHERE id = :id RETURNING *"), updates
    )
    await session.commit()
    obj = result.mappings().one_or_none()
    if obj is None:
        raise HTTPException(status_code=404, detail="Tenant not found")
    return obj
