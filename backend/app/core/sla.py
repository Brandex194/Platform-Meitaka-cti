"""SLA deadline calculation for cases.

Hours per level are taken from tenant's sla_config (DB) or the default below.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal

SLA_DEFAULT_HOURS: dict[str, int] = {
    "critical": 4,
    "high": 24,
    "medium": 120,   # 5 days
    "low": 360,      # 15 days
}

SlaState = Literal["ok", "expiring_soon", "breach"]
_EXPIRING_THRESHOLD_H = 1  # warn when less than 1 hour remains


def deadline(created_at: datetime, level: str, sla_config: dict | None = None) -> datetime:
    """Return the absolute deadline for a case."""
    hours = (sla_config or SLA_DEFAULT_HOURS).get(level, SLA_DEFAULT_HOURS.get(level, 24))
    return created_at + timedelta(hours=hours)


def sla_state(deadline_at: datetime | None, closed_at: datetime | None,
              now: datetime | None = None) -> SlaState:
    """Return current SLA state.

    - closed/resolved → always 'ok'
    - past deadline   → 'breach'
    - within 1h       → 'expiring_soon'
    - otherwise       → 'ok'
    """
    if closed_at is not None:
        return "ok"
    if deadline_at is None:
        return "ok"

    _now = now or datetime.now(tz=timezone.utc)
    if _now > deadline_at:
        return "breach"
    remaining = deadline_at - _now
    if remaining < timedelta(hours=_EXPIRING_THRESHOLD_H):
        return "expiring_soon"
    return "ok"


def hours_remaining(deadline_at: datetime | None, now: datetime | None = None) -> float | None:
    """Positive = time left; negative = hours past deadline; None = no deadline."""
    if deadline_at is None:
        return None
    _now = now or datetime.now(tz=timezone.utc)
    return (deadline_at - _now).total_seconds() / 3600
