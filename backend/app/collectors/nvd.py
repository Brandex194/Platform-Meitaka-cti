"""NVD CVE collector — incremental sync, rate-limited per spec (5 req/30s without key)."""
import asyncio
from datetime import datetime, timedelta, timezone

import httpx
import redis

from app.collectors.base import BaseCollector, register

_BASE = "https://services.nvd.nist.gov/rest/json/cves/2.0"
_PAGE = 2000


class NvdCollector(BaseCollector):
    name = "nvd"
    required_keys = []          # key is optional — raises rate limit
    schedule = "0 */4 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings
        r = redis.from_url(str(settings.redis_url))
        api_key = keys.get("NVD_API_KEY")
        headers = {"apiKey": api_key} if api_key else {}

        # Incremental: last 7 days (shortcut: full history on first run would take hours)
        since = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%S.000")
        until = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000")

        params = {
            "pubStartDate": since,
            "pubEndDate": until,
            "resultsPerPage": _PAGE,
            "startIndex": 0,
        }
        source_url = f"{_BASE}?pubStartDate={since}&pubEndDate={until}"

        async with httpx.AsyncClient(timeout=60, headers=headers) as client:
            while True:
                resp = await client.get(_BASE, params=params)
                if resp.status_code == 429:
                    await asyncio.sleep(30)
                    continue
                resp.raise_for_status()
                body = resp.json()
                for item in body.get("vulnerabilities", []):
                    self._publish(r, "vulnerability", source_url, item["cve"])
                total = body.get("totalResults", 0)
                params["startIndex"] += _PAGE
                if params["startIndex"] >= total:
                    break
                # shortcut: 6 req/30s without key; 50/30s with key
                await asyncio.sleep(6 if not api_key else 0.6)


register(NvdCollector())
