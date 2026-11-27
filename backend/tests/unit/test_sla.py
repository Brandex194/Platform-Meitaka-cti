"""Unit tests for SLA deadline and state machine."""
from datetime import datetime, timedelta, timezone

import pytest

from app.core.sla import (
    SLA_DEFAULT_HOURS,
    deadline,
    hours_remaining,
    sla_state,
)

_NOW = datetime(2026, 11, 27, 12, 0, 0, tzinfo=timezone.utc)


def _dl(hours: float) -> datetime:
    return _NOW + timedelta(hours=hours)


# ---------------------------------------------------------------------------
# Deadline calculation
# ---------------------------------------------------------------------------

def test_deadline_critical_uses_4h():
    dl = deadline(_NOW, "critical")
    assert dl == _NOW + timedelta(hours=4)


def test_deadline_high_uses_24h():
    dl = deadline(_NOW, "high")
    assert dl == _NOW + timedelta(hours=24)


def test_deadline_medium_uses_120h():
    dl = deadline(_NOW, "medium")
    assert dl == _NOW + timedelta(hours=120)


def test_deadline_low_uses_360h():
    dl = deadline(_NOW, "low")
    assert dl == _NOW + timedelta(hours=360)


def test_deadline_custom_sla_config():
    dl = deadline(_NOW, "critical", sla_config={"critical": 2})
    assert dl == _NOW + timedelta(hours=2)


# ---------------------------------------------------------------------------
# SLA state machine
# ---------------------------------------------------------------------------

def test_state_ok_when_plenty_of_time():
    assert sla_state(_dl(10), None, now=_NOW) == "ok"


def test_state_expiring_soon_within_1h():
    assert sla_state(_dl(0.5), None, now=_NOW) == "expiring_soon"


def test_state_expiring_soon_exact_boundary():
    # 1h remaining = not yet expiring
    assert sla_state(_dl(1.0), None, now=_NOW) == "ok"
    # 59m remaining = expiring_soon
    almost = _dl(59 / 60)
    assert sla_state(almost, None, now=_NOW) == "expiring_soon"


def test_state_breach_when_past_deadline():
    assert sla_state(_dl(-1), None, now=_NOW) == "breach"


def test_state_breach_at_exact_deadline():
    # Exactly at deadline = breach (deadline is exclusive)
    assert sla_state(_NOW, None, now=_NOW) == "breach"


def test_state_ok_when_closed():
    # Closed case is always OK even if past deadline
    assert sla_state(_dl(-10), _NOW, now=_NOW) == "ok"


def test_state_ok_when_no_deadline():
    assert sla_state(None, None, now=_NOW) == "ok"


# ---------------------------------------------------------------------------
# hours_remaining
# ---------------------------------------------------------------------------

def test_hours_remaining_positive_when_time_left():
    hr = hours_remaining(_dl(5), now=_NOW)
    assert hr is not None
    assert abs(hr - 5.0) < 0.01


def test_hours_remaining_negative_when_breached():
    hr = hours_remaining(_dl(-3), now=_NOW)
    assert hr is not None
    assert hr < 0


def test_hours_remaining_none_when_no_deadline():
    assert hours_remaining(None) is None
