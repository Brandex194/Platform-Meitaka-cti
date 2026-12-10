"""HIBP adapter — fixture mode only (paid API licence required for full access).

In fixture mode this collector does nothing at collect() time; the pipeline
consumer handles pre-loaded HIBP fixture data injected via seed/.
"""

from app.collectors.base import BaseCollector, register


class HibpCollector(BaseCollector):
    name = "hibp"
    required_keys = ["HIBP_API_KEY"]
    schedule = "0 3 * * *"

    async def collect(self, keys: dict) -> None:
        # shortcut: fixture mode — real API requires paid key; seed data loaded separately
        if not keys.get("HIBP_API_KEY"):
            return
        # Live mode: enumerate breach data per domain (requires Enterprise key)
        # TODO: implement when API key is available (see docs/SOURCES.md)


register(HibpCollector())
