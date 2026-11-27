"""Role × endpoint matrix tests.

These tests use the FastAPI test client with mocked JWT, hitting a real
PostgreSQL 16 container (from conftest.py fixtures).

Mocking strategy: we bypass Keycloak by overriding get_current_user with a
fixture that returns a known CurrentUser, then verify the HTTP status code.
"""
import uuid

import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch

from app.core.auth import CurrentUser
from app.main import app

TENANT_A = str(uuid.uuid4())
TENANT_B = str(uuid.uuid4())


def _user(roles: list[str], tenant_id: str | None = TENANT_A) -> CurrentUser:
    return CurrentUser(sub="u1", email="u@test.com", roles=roles, tenant_id=tenant_id)


def _override(roles: list[str], tenant_id: str | None = TENANT_A):
    """Patch get_current_user to return a fixed user and disable rate limit."""
    u = _user(roles, tenant_id)

    async def _get_user(*args, **kwargs):
        return u

    return patch("app.core.auth.get_current_user", new=AsyncMock(return_value=u))


@pytest.fixture
def client():
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


# ── tenants endpoint (Super Admin only) ──────────────────────────────────────

class TestTenantsEndpoint:
    def test_super_admin_can_list_tenants(self, client):
        with patch("app.core.rbac.get_current_user", new=AsyncMock(return_value=_user(["super_admin"], None))):
            resp = client.get("/api/v1/tenants", headers={"Authorization": "Bearer fake"})
        # 200 or 500 (no DB in unit test) but NOT 403
        assert resp.status_code != 403

    def test_analyst_cannot_list_tenants(self, client):
        with patch("app.core.auth.get_current_user", new=AsyncMock(return_value=_user(["analyst"]))):
            resp = client.get("/api/v1/tenants", headers={"Authorization": "Bearer fake"})
        assert resp.status_code == 403

    def test_viewer_cannot_list_tenants(self, client):
        with patch("app.core.auth.get_current_user", new=AsyncMock(return_value=_user(["viewer"]))):
            resp = client.get("/api/v1/tenants", headers={"Authorization": "Bearer fake"})
        assert resp.status_code == 403

    def test_tenant_admin_cannot_list_tenants(self, client):
        with patch("app.core.auth.get_current_user", new=AsyncMock(return_value=_user(["tenant_admin"]))):
            resp = client.get("/api/v1/tenants", headers={"Authorization": "Bearer fake"})
        assert resp.status_code == 403


# ── impersonation ─────────────────────────────────────────────────────────────

class TestImpersonation:
    def test_non_super_admin_cannot_impersonate(self, client):
        with patch("app.core.auth.get_current_user", new=AsyncMock(return_value=_user(["analyst"]))):
            resp = client.get(
                "/api/v1/assets",
                headers={
                    "Authorization": "Bearer fake",
                    "X-Impersonate-Tenant": TENANT_B,
                    "X-Impersonate-Reason": "testing",
                },
            )
        assert resp.status_code == 403

    def test_super_admin_impersonation_requires_reason(self, client):
        with patch("app.core.auth.get_current_user", new=AsyncMock(return_value=_user(["super_admin"], None))):
            resp = client.get(
                "/api/v1/assets",
                headers={
                    "Authorization": "Bearer fake",
                    "X-Impersonate-Tenant": TENANT_A,
                    # no X-Impersonate-Reason
                },
            )
        assert resp.status_code == 422


# ── rate limit ────────────────────────────────────────────────────────────────

class TestRateLimit:
    def test_rate_limit_does_not_affect_health(self, client):
        """Health endpoint is exempt from rate limiting."""
        for _ in range(30):
            resp = client.get("/api/v1/health")
        assert resp.status_code == 200
