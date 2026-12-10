"""Integration tests: attack, arsenal, sightings, victimology endpoints."""
import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import CurrentUser
from app.core.rbac import get_tenant_session


def _make_user(tenant_id: str | None = None) -> CurrentUser:
    tid = tenant_id or str(uuid.uuid4())
    u = CurrentUser(sub="u1", email="t@test.com", roles=["analyst"], tenant_id=tid)
    u.effective_tenant_id = tid
    return u


def _mock_dep(rows=None):
    result = MagicMock()
    result.mappings.return_value.all.return_value = rows or []
    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=result)

    async def _dep():
        return mock_session, _make_user()

    return _dep


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=True)


# ── Auth guards ──────────────────────────────────────────────────────────────

@pytest.mark.parametrize("path", [
    "/api/v1/attack/techniques",
    "/api/v1/attack/coverage",
    "/api/v1/arsenal/malware",
    "/api/v1/arsenal/stats",
    "/api/v1/sightings",
    "/api/v1/sightings/stats",
    "/api/v1/victimology/sectors",
    "/api/v1/victimology/victims",
    "/api/v1/victimology/groups",
])
def test_requires_auth(client, path):
    resp = client.get(path)
    assert resp.status_code in (401, 403)


# ── ATT&CK ──────────────────────────────────────────────────────────────────

def test_attack_techniques_shape(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/attack/techniques")
        assert resp.status_code == 200
        body = resp.json()
        assert "tactics" in body and "total" in body
        assert isinstance(body["tactics"], list)
        assert len(body["tactics"]) == 12
        for tac in body["tactics"]:
            assert "id" in tac and "label" in tac and "techniques" in tac
    finally:
        app.dependency_overrides.clear()


def test_attack_coverage_empty(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/attack/coverage")
        assert resp.status_code == 200
        assert isinstance(resp.json(), dict)
    finally:
        app.dependency_overrides.clear()


# ── Arsenal ─────────────────────────────────────────────────────────────────

def test_arsenal_malware_list(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/arsenal/malware")
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
    finally:
        app.dependency_overrides.clear()


def test_arsenal_stats_shape(client):
    result = MagicMock()
    result.mappings.return_value.one.return_value = {
        "families": 5,
        "total_victims": 42,
        "sectors_hit": 8,
        "latest_post": None,
    }
    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=result)

    async def _dep():
        return mock_session, _make_user()

    app.dependency_overrides[get_tenant_session] = _dep
    try:
        resp = client.get("/api/v1/arsenal/stats")
        assert resp.status_code == 200
        body = resp.json()
        assert "families" in body and "total_victims" in body
    finally:
        app.dependency_overrides.clear()


# ── Sightings ────────────────────────────────────────────────────────────────

def test_sightings_list(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/sightings")
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
    finally:
        app.dependency_overrides.clear()


def test_sightings_filter_by_type(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/sightings?ioc_type=ip")
        assert resp.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_sightings_stats_shape(client):
    result = MagicMock()
    result.mappings.return_value.one.return_value = {
        "total": 100, "sources": 3, "ioc_types": 4, "last_24h": 5, "last_7d": 20,
    }
    mock_session = MagicMock()
    mock_session.execute = AsyncMock(return_value=result)

    async def _dep():
        return mock_session, _make_user()

    app.dependency_overrides[get_tenant_session] = _dep
    try:
        resp = client.get("/api/v1/sightings/stats")
        assert resp.status_code == 200
        body = resp.json()
        assert "total" in body and "last_24h" in body and "last_7d" in body
    finally:
        app.dependency_overrides.clear()


# ── Victimology ──────────────────────────────────────────────────────────────

def test_victimology_sectors(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/victimology/sectors")
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
    finally:
        app.dependency_overrides.clear()


def test_victimology_victims(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/victimology/victims")
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
    finally:
        app.dependency_overrides.clear()


def test_victimology_victims_with_filters(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/victimology/victims?sector=Finance&group=LockBit")
        assert resp.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_victimology_groups(client):
    app.dependency_overrides[get_tenant_session] = _mock_dep()
    try:
        resp = client.get("/api/v1/victimology/groups")
        assert resp.status_code == 200
        assert isinstance(resp.json(), list)
    finally:
        app.dependency_overrides.clear()
