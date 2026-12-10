"""ThreatFox (abuse.ch) IOC collector — non-commercial fair use."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://threatfox-api.abuse.ch/api/v1/"


class ThreatfoxCollector(BaseCollector):
    name = "threatfox"
    required_keys = ["auth_key"]
    schedule = "0 */3 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        payload = {"query": "get_iocs", "days": 1}
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(_URL, json=payload)
            resp.raise_for_status()

        body = resp.json()
        for ioc in body.get("data") or []:
            self._publish(r, "ioc", _URL, ioc)


register(ThreatfoxCollector())
