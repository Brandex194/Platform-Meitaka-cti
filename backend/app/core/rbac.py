"""RBAC dependencies — role matrix from spec."""

from fastapi import Depends, Header, HTTPException, status

from app.core.auth import CurrentUser, get_current_user
from app.db.rls import set_tenant
from app.db.session import AsyncSession, get_session

_403 = HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")


def require_roles(*roles: str):
    """Dependency that checks the caller has at least one of the given roles."""

    async def _dep(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.has_role(*roles):
            raise _403
        return user

    return _dep


def require_tenant_roles(*roles: str):
    """Like require_roles but also ensures the user has a tenant_id.
    super_admin is exempt from the tenant check — they supply tenant via query param or impersonation header.
    """

    async def _dep(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.has_role(*roles):
            raise _403
        if user.is_super_admin:
            return user
        if not user.tenant_id and not user.effective_tenant_id:
            raise _403
        return user

    return _dep


async def get_tenant_session(
    user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
    x_impersonate_tenant: str | None = Header(default=None),
    x_impersonate_reason: str | None = Header(default=None),
) -> tuple[AsyncSession, CurrentUser]:
    """
    Resolve the effective tenant for this request and set RLS context.
    Super Admin may impersonate a tenant via headers with a mandatory reason.
    """
    tid = user.tenant_id

    if x_impersonate_tenant:
        if not user.is_super_admin:
            raise _403
        if not x_impersonate_reason or not x_impersonate_reason.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="X-Impersonate-Reason is required for impersonation",
            )
        import json as _json

        from sqlalchemy import text

        await session.execute(
            text(
                "INSERT INTO audit_log (actor_id, action, entity_type, metadata) "
                "VALUES (:actor, 'impersonate', 'tenant', :meta)"
            ),
            {
                "actor": user.sub,
                "meta": _json.dumps(
                    {"tenant_id": x_impersonate_tenant, "reason": x_impersonate_reason}
                ),
            },
        )
        tid = x_impersonate_tenant
        user.effective_tenant_id = tid

    if tid:
        await set_tenant(session, tid)

    return session, user
