"""Integration test: dashboard endpoint shape and auth guard."""
import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import CurrentUser
from app.core.rbac import get_tenant_session


def _make_user(tenant_id: str) -> CurrentUser:
    u = CurrentUser(sub="u1", email="t@test.com", roles=["analyst"], tenant_id=tenant_id)
    u.effective_tenant_id = tenant_id
    return u


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=True)


def test_dashboard_requires_auth(client):
    resp = client.get("/api/v1/dashboard/summary")
    assert resp.status_code in (401, 403)


def test_dashboard_summary_shape(client):
    """Endpoint returns the four expected keys."""
    tid = str(uuid.uuid4())
    user = _make_user(tid)

    empty = MagicMock()
    empty.mappings.return_value.all.return_value = []

    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=empty)

    async def _dep():
        return mock_session, user

    app.dependency_overrides[get_tenant_session] = _dep
    try:
        resp = client.get("/api/v1/dashboard/summary")
        assert resp.status_code == 200
        body = resp.json()
        assert set(body.keys()) == {"active_campaigns", "critical_cves", "risk_clients", "ioc_matches"}
        # All four should be lists
        for key in body:
            assert isinstance(body[key], list), f"{key} should be a list"
    finally:
        app.dependency_overrides.clear()


def test_dashboard_data_is_empty_without_matching_tenant(client):
    """With an empty DB session (no rows), all blocks are empty lists."""
    tid = str(uuid.uuid4())
    user = _make_user(tid)
    empty = MagicMock()
    empty.mappings.return_value.all.return_value = []
    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=empty)

    async def _dep():
        return mock_session, user

    app.dependency_overrides[get_tenant_session] = _dep
    try:
        resp = client.get("/api/v1/dashboard/summary")
        body = resp.json()
        for key in ("active_campaigns", "critical_cves", "risk_clients", "ioc_matches"):
            assert body[key] == []
    finally:
        app.dependency_overrides.clear()
