"""phishunt.io collector — CC0, no key required."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://phishunt.io/feed.txt"


class PhishuntCollector(BaseCollector):
    name = "phishunt"
    required_keys = []
    schedule = "0 */4 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        for line in resp.text.splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                self._publish(r, "phishing_url", _URL, {"url": line, "source": "phishunt"})


register(PhishuntCollector())
