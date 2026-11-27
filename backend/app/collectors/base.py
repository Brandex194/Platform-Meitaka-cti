"""Collector base class + in-process registry."""
from __future__ import annotations

import json
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

import redis

from app.core.config import settings

STREAM = "raw-observations"
DEAD_STREAM = "raw-observations-dead"


@dataclass
class CollectorStatus:
    name: str
    enabled: bool
    missing_keys: list[str]
    mode: str  # "live" | "fixture" | "disabled"


class BaseCollector(ABC):
    name: str
    required_keys: list[str] = []
    schedule: str = "0 */6 * * *"  # cron, default every 6 h

    def is_enabled(self, keys: dict[str, str]) -> bool:
        return all(keys.get(k) for k in self.required_keys)

    def missing_keys(self, keys: dict[str, str]) -> list[str]:
        return [k for k in self.required_keys if not keys.get(k)]

    @abstractmethod
    async def collect(self, keys: dict[str, str]) -> None:
        """Fetch data and publish observations to raw-observations stream."""

    def _publish(self, r: redis.Redis, obs_type: str, source_url: str, data: dict[str, Any]) -> None:
        r.xadd(
            STREAM,
            {
                "source": self.name,
                "type": obs_type,
                "source_url": source_url,
                "retrieved_at": datetime.now(timezone.utc).isoformat(),
                "data": json.dumps(data),
            },
        )


# Global registry — collectors register themselves at import time
_registry: dict[str, BaseCollector] = {}


def register(collector: BaseCollector) -> None:
    _registry[collector.name] = collector


def get_all() -> list[BaseCollector]:
    return list(_registry.values())


def get(name: str) -> BaseCollector | None:
    return _registry.get(name)
