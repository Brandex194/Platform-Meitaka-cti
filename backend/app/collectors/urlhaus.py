"""URLhaus (abuse.ch) collector — non-commercial fair use."""

import csv
import io

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://urlhaus.abuse.ch/downloads/csv_recent/"


class UrlhausCollector(BaseCollector):
    name = "urlhaus"
    required_keys = []
    schedule = "0 */2 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        # URLhaus CSV has comment lines starting with #
        lines = [ln for ln in resp.text.splitlines() if not ln.startswith("#")]
        reader = csv.DictReader(io.StringIO("\n".join(lines)))
        for row in reader:
            if row.get("url"):
                self._publish(r, "phishing_url", _URL, row)


register(UrlhausCollector())
