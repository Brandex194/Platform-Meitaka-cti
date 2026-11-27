"""Unit tests for exposure job state machine and analyze helper.

These tests run with no DB and no Redis — they stub only the two
integration points (Redis client, Celery task delay) so the state
transitions are tested in isolation.
"""
from __future__ import annotations

import json
import uuid
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import CurrentUser
from app.core.rbac import get_tenant_session, require_tenant_roles


def _user(tid: str, roles: list[str] = ("analyst",)) -> CurrentUser:
    u = CurrentUser(sub="u1", email="t@test.com", roles=list(roles), tenant_id=tid)
    u.effective_tenant_id = tid
    return u


@pytest.fixture
def client():
    return TestClient(app, raise_server_exceptions=True)


def _mock_session(user: CurrentUser):
    session = MagicMock()

    async def _dep():
        return session, user

    return _dep


# ---------------------------------------------------------------------------
# Job lifecycle tests (stubbed Redis + Celery)
# ---------------------------------------------------------------------------

def test_queued_state_on_post(client):
    tid = str(uuid.uuid4())
    user = _user(tid)
    store = {}

    mock_redis = MagicMock()

    def _set(key, val, ex=None):
        store[key] = json.loads(val)

    mock_redis.set.side_effect = _set

    with patch("app.api.v1.exposure._redis", return_value=mock_redis), \
         patch("app.workers.tasks.analyze_exposure") as mock_task:
        mock_task.delay.return_value = None
        app.dependency_overrides[get_tenant_session] = _mock_session(user)
        app.dependency_overrides[require_tenant_roles("analyst")] = lambda: None
        try:
            resp = client.post("/api/v1/exposure/analyze")
            assert resp.status_code == 202
            body = resp.json()
            assert body["status"] == "queued"
            assert "job_id" in body
            job_key = f"exposure:job:{body['job_id']}"
            assert store[job_key]["status"] == "queued"
        finally:
            app.dependency_overrides.clear()


def test_get_completed_job(client):
    tid = str(uuid.uuid4())
    job_id = str(uuid.uuid4())
    user = _user(tid)

    payload = json.dumps({
        "job_id": job_id,
        "tenant_id": tid,
        "status": "completed",
        "result": {"tenant_score": 0.5, "assets": []},
    })
    mock_redis = MagicMock()
    mock_redis.get.return_value = payload

    with patch("app.api.v1.exposure._redis", return_value=mock_redis):
        app.dependency_overrides[get_tenant_session] = _mock_session(user)
        try:
            resp = client.get(f"/api/v1/exposure/jobs/{job_id}")
            assert resp.status_code == 200
            assert resp.json()["status"] == "completed"
        finally:
            app.dependency_overrides.clear()


def test_get_failed_job_returns_error_message(client):
    tid = str(uuid.uuid4())
    job_id = str(uuid.uuid4())
    user = _user(tid)

    payload = json.dumps({
        "job_id": job_id,
        "tenant_id": tid,
        "status": "failed",
        "error": "DB connection refused",
    })
    mock_redis = MagicMock()
    mock_redis.get.return_value = payload

    with patch("app.api.v1.exposure._redis", return_value=mock_redis):
        app.dependency_overrides[get_tenant_session] = _mock_session(user)
        try:
            resp = client.get(f"/api/v1/exposure/jobs/{job_id}")
            assert resp.status_code == 200
            body = resp.json()
            assert body["status"] == "failed"
            assert "DB connection" in body["error"]
        finally:
            app.dependency_overrides.clear()


def test_get_missing_job_404(client):
    tid = str(uuid.uuid4())
    user = _user(tid)
    mock_redis = MagicMock()
    mock_redis.get.return_value = None

    with patch("app.api.v1.exposure._redis", return_value=mock_redis):
        app.dependency_overrides[get_tenant_session] = _mock_session(user)
        try:
            resp = client.get(f"/api/v1/exposure/jobs/{uuid.uuid4()}")
            assert resp.status_code == 404
        finally:
            app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Access-control tests
# ---------------------------------------------------------------------------

def test_viewer_cannot_start_analysis(client):
    tid = str(uuid.uuid4())
    viewer = _user(tid, roles=["viewer"])
    # Keep require_tenant_roles guard live; only override session
    app.dependency_overrides[get_tenant_session] = _mock_session(viewer)
    try:
        resp = client.post("/api/v1/exposure/analyze")
        assert resp.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_analyst_tenant_a_cannot_read_tenant_b_job(client):
    tid_a = str(uuid.uuid4())
    tid_b = str(uuid.uuid4())
    job_id = str(uuid.uuid4())
    analyst_a = _user(tid_a)

    payload = json.dumps({"job_id": job_id, "tenant_id": tid_b, "status": "completed", "result": {}})
    mock_redis = MagicMock()
    mock_redis.get.return_value = payload

    with patch("app.api.v1.exposure._redis", return_value=mock_redis):
        app.dependency_overrides[get_tenant_session] = _mock_session(analyst_a)
        try:
            resp = client.get(f"/api/v1/exposure/jobs/{job_id}")
            assert resp.status_code == 403
        finally:
            app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Consistency: run_exposure delegates to compute_asset_score
# ---------------------------------------------------------------------------

def test_run_exposure_delegates_to_compute_asset_score():
    import inspect
    from app.exposure.analyze import run_exposure
    src = inspect.getsource(run_exposure)
    assert "compute_asset_score" in src, "run_exposure must call compute_asset_score"


def test_run_exposure_raises_on_missing_sources():
    import asyncio
    from unittest.mock import AsyncMock
    from app.exposure.analyze import run_exposure

    mock_session = MagicMock()
    asset_row = MagicMock()
    asset_row.mappings.return_value.all.return_value = [
        {"id": uuid.UUID(str(uuid.uuid4())), "name": "test", "reachability": "internal", "criticality": 3}
    ]
    mock_session.execute = AsyncMock(return_value=asset_row)

    with patch("app.exposure.analyze.compute_asset_score", new=AsyncMock(return_value={
        "score": 0.5, "level": "medium",
        "why": [{"sources": []}],
    })):
        with pytest.raises(ValueError, match="no sources"):
            asyncio.run(run_exposure(mock_session, str(uuid.uuid4())))
