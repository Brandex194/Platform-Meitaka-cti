"""MITRE ATT&CK collector — CC BY 4.0, Enterprise matrix via TAXII 2.1."""

import httpx
import redis

from app.collectors.base import BaseCollector, register

_URL = "https://raw.githubusercontent.com/mitre/cti/master/enterprise-attack/enterprise-attack.json"


class AttackCollector(BaseCollector):
    name = "attack"
    required_keys = []
    schedule = "0 8 * * 1"  # weekly Monday

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        async with httpx.AsyncClient(timeout=120, follow_redirects=True) as client:
            resp = await client.get(_URL)
            resp.raise_for_status()

        bundle = resp.json()
        for obj in bundle.get("objects", []):
            if obj.get("type") == "attack-pattern":
                self._publish(r, "attack_technique", _URL, obj)


register(AttackCollector())
