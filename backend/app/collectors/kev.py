"""CISA KEV collector — public domain, no API key required."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"


class KevCollector(BaseCollector):
    name = "kev"
    required_keys = []
    schedule = "0 6 * * *"

    async def collect(self, keys: dict) -> None:
        r = redis.from_url(
            str(__import__("app.core.config", fromlist=["settings"]).settings.redis_url)
        )
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        for vuln in resp.json().get("vulnerabilities", []):
            self._publish(r, "kev_entry", _URL, vuln)


register(KevCollector())
