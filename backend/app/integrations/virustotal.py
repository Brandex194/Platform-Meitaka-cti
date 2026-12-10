"""VirusTotal v3 integration.

Rate limit: 4 requests/minute per tenant key (sliding window via Redis INCR).
Cache:      results cached 24 h in Redis (key = sha256 of ioc_value).
Security:   API key never logged or returned in responses.
"""

from __future__ import annotations

import hashlib
import json
import logging
import time
from urllib.parse import quote as _urlencode

import httpx

log = logging.getLogger(__name__)

_VT_BASE = "https://www.virustotal.com/api/v3"
_CACHE_TTL = 86400
_RATE_WINDOW = 60
_RATE_LIMIT = 4


class RateLimitExceeded(Exception):
    pass


class VirusTotalClient:
    """Async VT client with per-tenant rate limiting and 24h caching.

    _now_fn is injectable for deterministic tests.
    API key is never logged or returned to callers.
    """

    def __init__(self, api_key: str, redis, tenant_id: str, _now_fn=None):
        self._key = api_key
        self._redis = redis
        self._tenant = tenant_id
        self._now = _now_fn or time.time

    def _check_rate_limit(self) -> None:
        window_key = f"vt:rate:{self._tenant}:{int(self._now()) // _RATE_WINDOW}"
        count = self._redis.incr(window_key)
        if count == 1:
            self._redis.expire(window_key, _RATE_WINDOW)
        if count > _RATE_LIMIT:
            raise RateLimitExceeded(f"VT rate limit: {_RATE_LIMIT} req/{_RATE_WINDOW}s")

    @staticmethod
    def _cache_key(ioc_value: str) -> str:
        return f"vt:cache:{hashlib.sha256(ioc_value.encode()).hexdigest()}"

    def _from_cache(self, ioc_value: str) -> dict | None:
        raw = self._redis.get(self._cache_key(ioc_value))
        return json.loads(raw) if raw else None

    def _to_cache(self, ioc_value: str, result: dict) -> None:
        self._redis.set(self._cache_key(ioc_value), json.dumps(result), ex=_CACHE_TTL)

    async def lookup(self, ioc_value: str, ioc_type: str) -> dict:
        """Enrich an IOC. Returns sanitised dict (no API key)."""
        cached = self._from_cache(ioc_value)
        if cached is not None:
            return cached

        self._check_rate_limit()

        _v = _urlencode(ioc_value, safe="")
        endpoint_map = {
            "ip": f"/ip_addresses/{_v}",
            "domain": f"/domains/{_v}",
            "url": f"/urls/{hashlib.sha256(ioc_value.encode()).hexdigest()}",
            "hash": f"/files/{_v}",
        }
        path = endpoint_map.get(ioc_type, f"/search?query={_v}")

        async with httpx.AsyncClient(timeout=10.0) as http:
            resp = await http.get(
                f"{_VT_BASE}{path}",
                headers={"x-apikey": self._key},
            )

        if resp.status_code == 404:
            result: dict = {"found": False, "ioc_value": ioc_value, "ioc_type": ioc_type}
        elif resp.status_code != 200:
            log.warning("VT HTTP %s for ioc_type=%s", resp.status_code, ioc_type)
            result = {"error": f"VT HTTP {resp.status_code}", "found": False}
        else:
            attrs = resp.json().get("data", {}).get("attributes", {})
            stats = attrs.get("last_analysis_stats", {})
            result = {
                "found": True,
                "ioc_value": ioc_value,
                "ioc_type": ioc_type,
                "malicious": stats.get("malicious", 0),
                "suspicious": stats.get("suspicious", 0),
                "harmless": stats.get("harmless", 0),
                "reputation": attrs.get("reputation"),
                "tags": attrs.get("tags", []),
                "source": "virustotal",
            }

        self._to_cache(ioc_value, result)
        return result
