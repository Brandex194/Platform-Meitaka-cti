"""Audit log — Super Admin reads all; tenant roles read only their own tenant's log."""
from fastapi import APIRouter, Depends
from sqlalchemy import text

from app.core.auth import get_current_user, CurrentUser
from app.core.rbac import require_roles, get_tenant_session
from app.db.session import AsyncSession, get_session
from app.schemas.audit import AuditLogRead

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=list[AuditLogRead])
async def get_audit_log(
    user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    limit: int = 100,
):
    if user.is_super_admin:
        rows = await session.execute(
            text("SELECT * FROM audit_log ORDER BY created_at DESC LIMIT :lim"),
            {"lim": limit},
        )
    else:
        if not user.tenant_id:
            return []
        rows = await session.execute(
            text(
                "SELECT * FROM audit_log WHERE tenant_id = :tid "
                "ORDER BY created_at DESC LIMIT :lim"
            ),
            {"tid": user.tenant_id, "lim": limit},
        )
    return rows.mappings().all()
