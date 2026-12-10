"""JWT validation against Keycloak JWKS. Tenant is extracted only from the signed token."""

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import settings

_bearer = HTTPBearer(auto_error=True)

# Simple in-memory JWKS cache (invalidated after 5 minutes)
_jwks_cache: dict[str, Any] = {}
_jwks_fetched_at: float = 0.0
_JWKS_TTL = 300  # seconds
_jwks_lock = asyncio.Lock()


async def _get_jwks() -> dict:
    global _jwks_cache, _jwks_fetched_at
    now = time.monotonic()
    if _jwks_cache and now - _jwks_fetched_at < _JWKS_TTL:
        return _jwks_cache
    async with _jwks_lock:
        if _jwks_cache and now - _jwks_fetched_at < _JWKS_TTL:
            return _jwks_cache
        url = f"{settings.keycloak_server_url}/realms/{settings.keycloak_realm}/protocol/openid-connect/certs"
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(url)
            resp.raise_for_status()
        _jwks_cache = resp.json()
        _jwks_fetched_at = time.monotonic()
        return _jwks_cache


@dataclass
class CurrentUser:
    sub: str
    email: str
    roles: list[str]
    tenant_id: str | None  # None for Super Admin
    is_super_admin: bool = field(init=False)
    # Set by impersonation middleware
    effective_tenant_id: str | None = None

    def __post_init__(self) -> None:
        self.is_super_admin = "super_admin" in self.roles
        if self.effective_tenant_id is None:
            self.effective_tenant_id = self.tenant_id

    def has_role(self, *roles: str) -> bool:
        return any(r in self.roles for r in roles)


_401 = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")


async def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(_bearer),
) -> CurrentUser:
    try:
        jwks = await _get_jwks()
        payload = jwt.decode(
            creds.credentials,
            jwks,
            algorithms=["RS256"],
            audience=settings.keycloak_client_id,
            options={"verify_exp": True},
        )
    except JWTError as exc:
        raise _401 from exc

    sub = payload.get("sub", "")
    email = payload.get("email", "")
    realm_roles: list[str] = payload.get("realm_access", {}).get("roles", [])
    tenant_id: str | None = payload.get("tenant_id") or None

    return CurrentUser(sub=sub, email=email, roles=realm_roles, tenant_id=tenant_id)
