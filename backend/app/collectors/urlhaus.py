"""URLhaus (abuse.ch) collector — non-commercial fair use."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://urlhaus-api.abuse.ch/v1/urls/recent/"


class UrlhausCollector(BaseCollector):
    name = "urlhaus"
    required_keys = ["auth_key"]
    schedule = "0 */2 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(_URL, data={"limit": 1000})
            resp.raise_for_status()

        body = resp.json()
        for row in body.get("urls") or []:
            if row.get("url"):
                self._publish(r, "phishing_url", _URL, row)


register(UrlhausCollector())
