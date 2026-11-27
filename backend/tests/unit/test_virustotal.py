"""Unit tests for VirusTotal rate-limiter and cache.

No real HTTP calls: httpx is patched; Redis is a simple dict stub.
Live tests (real VT API) only run with -m live.
"""
from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.integrations.virustotal import RateLimitExceeded, VirusTotalClient

_TENANT = "tid-test"
_KEY = "not-a-real-key"


class _FakeRedis:
    def __init__(self):
        self._store: dict = {}

    def incr(self, key: str) -> int:
        self._store[key] = self._store.get(key, 0) + 1
        return self._store[key]

    def expire(self, key: str, seconds: int) -> None:
        pass

    def get(self, key: str):
        return self._store.get(key)

    def set(self, key: str, value, ex: int | None = None) -> None:
        self._store[key] = value


def _client(now_fn=None) -> tuple[VirusTotalClient, _FakeRedis]:
    r = _FakeRedis()
    return VirusTotalClient(_KEY, r, _TENANT, _now_fn=now_fn), r


# ---------------------------------------------------------------------------
# Rate limiter — simulated clock
# ---------------------------------------------------------------------------

def test_first_4_requests_allowed():
    c, _ = _client(now_fn=lambda: 1000)
    for _ in range(4):
        c._check_rate_limit()


def test_5th_request_raises():
    c, _ = _client(now_fn=lambda: 1000)
    for _ in range(4):
        c._check_rate_limit()
    with pytest.raises(RateLimitExceeded):
        c._check_rate_limit()


def test_new_window_resets_counter():
    tick = [1000]
    c, _ = _client(now_fn=lambda: tick[0])
    for _ in range(4):
        c._check_rate_limit()
    tick[0] = 1061  # next 60s window
    for _ in range(4):
        c._check_rate_limit()  # must not raise


def test_rate_key_scoped_to_tenant():
    c, r = _client(now_fn=lambda: 1200)
    c._check_rate_limit()
    assert any(_TENANT in k for k in r._store)


# ---------------------------------------------------------------------------
# Cache
# ---------------------------------------------------------------------------

def test_cache_hit_skips_http_and_rate_limit():
    c, r = _client()
    r.set(c._cache_key("1.2.3.4"), json.dumps({"found": True, "ioc_value": "1.2.3.4"}))
    result = asyncio.run(c.lookup("1.2.3.4", "ip"))
    assert result["found"] is True
    assert all("rate" not in k for k in r._store)  # no rate key created


def test_cache_populated_after_successful_lookup():
    c, r = _client(now_fn=lambda: 1000)
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "data": {"attributes": {
            "last_analysis_stats": {"malicious": 3, "suspicious": 0, "harmless": 50},
            "reputation": -5, "tags": [],
        }}
    }
    with patch("httpx.AsyncClient.get", new=AsyncMock(return_value=mock_resp)):
        asyncio.run(c.lookup("evil.com", "domain"))
    assert r.get(c._cache_key("evil.com")) is not None


def test_api_key_absent_from_result():
    c, _ = _client(now_fn=lambda: 1000)
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"data": {"attributes": {}}}
    with patch("httpx.AsyncClient.get", new=AsyncMock(return_value=mock_resp)):
        result = asyncio.run(c.lookup("x.x.x.x", "ip"))
    assert _KEY not in json.dumps(result)


def test_404_returns_found_false():
    c, _ = _client(now_fn=lambda: 1000)
    mock_resp = MagicMock()
    mock_resp.status_code = 404
    with patch("httpx.AsyncClient.get", new=AsyncMock(return_value=mock_resp)):
        result = asyncio.run(c.lookup("nope.example", "domain"))
    assert result["found"] is False


# ---------------------------------------------------------------------------
# Live (skipped by default)
# ---------------------------------------------------------------------------

@pytest.mark.live
def test_live_vt_lookup():
    import os
    key = os.environ.get("VT_API_KEY")
    if not key:
        pytest.skip("VT_API_KEY not set")
    import redis as redis_lib
    r = redis_lib.Redis()
    c = VirusTotalClient(key, r, "live-test")
    result = asyncio.run(c.lookup("1.1.1.1", "ip"))
    assert "malicious" in result
