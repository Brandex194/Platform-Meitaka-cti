"""ransomware.live collector — public API, non-commercial use."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://api.ransomware.live/recentvictims"


class RansomwareLiveCollector(BaseCollector):
    name = "ransomware_live"
    required_keys = []
    schedule = "0 */6 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=30, follow_redirects=True) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        for post in resp.json():
            self._publish(r, "ransomware_post", _URL, post)


register(RansomwareLiveCollector())
