"""EPSS (FIRST) collector — CC BY 4.0, no key required."""

import csv
import io

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://epss.cyentia.com/epss_scores-current.csv.gz"


class EpssCollector(BaseCollector):
    name = "epss"
    required_keys = []
    schedule = "0 7 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=120, follow_redirects=True) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        import gzip

        content = gzip.decompress(resp.content).decode()
        reader = csv.DictReader(io.StringIO(content))
        for row in reader:
            if row.get("cve"):
                self._publish(r, "epss_score", _URL, row)


register(EpssCollector())
