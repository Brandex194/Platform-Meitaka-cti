"""Alert engine.

- Rise: immediate alert (in-app + webhook + email)
- Drop: informational notification only (low priority)
- Hysteresis: handled by level_with_hysteresis() in formulas.py
- Anti-flapping: Redis key with 24h TTL per (tenant, entity, from, to)
- Each alert stores the "why" payload at firing time
- Tenant isolation: RLS applies to alerts table
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime

import redis

from app.core.config import settings

log = logging.getLogger(__name__)

_FLAP_TTL = 86400  # 24 hours in seconds


def _r() -> redis.Redis:
    return redis.from_url(str(settings.redis_url), decode_responses=True)


def _flap_key(tenant_id: str, entity_id: str, level_from: str, level_to: str) -> str:
    return f"flap:{tenant_id}:{entity_id}:{level_from}:{level_to}"


def should_fire(
    tenant_id: str,
    entity_id: str,
    level_from: str,
    level_to: str,
    is_rise: bool,
) -> bool:
    """Return True if the alert should fire (not flapping, is a rise or first occurrence)."""
    if not is_rise:
        return False  # drops are informational only, no alert
    key = _flap_key(tenant_id, entity_id, level_from, level_to)
    r = _r()
    # NX = set only if not exists; returns True when key was set (not suppressed)
    result = r.set(key, "1", ex=_FLAP_TTL, nx=True)
    return result is not None


async def fire_alert(
    session,
    tenant_id: str,
    entity_type: str,
    entity_id: str,
    level_from: str,
    level_to: str,
    why: dict,
    score: float,
) -> str | None:
    """Write alert to DB and dispatch to configured channels. Returns alert id or None if suppressed."""
    from sqlalchemy import text

    is_rise = _LEVELS.index(level_to) > _LEVELS.index(level_from)
    if not should_fire(tenant_id, entity_id, level_from, level_to, is_rise):
        # Informational log for drops
        if not is_rise:
            log.info(
                "Score drop (informational): tenant=%s entity=%s %s→%s",
                tenant_id,
                entity_id,
                level_from,
                level_to,
            )
        return None

    now = datetime.now(UTC)
    result = await session.execute(
        text("""
            INSERT INTO alerts
              (tenant_id, entity_type, entity_id, level_from, level_to, why, created_at)
            VALUES (:tid::uuid, :etype, :eid::uuid, :lf, :lt, :why::jsonb, :ts)
            RETURNING id
        """),
        {
            "tid": tenant_id,
            "etype": entity_type,
            "eid": entity_id,
            "lf": level_from,
            "lt": level_to,
            "why": json.dumps(why),
            "ts": now,
        },
    )
    alert_id = str(result.scalar())

    # Channels: in-app stored in DB (done above); dispatch webhook + email async
    await _dispatch_channels(session, tenant_id, alert_id, entity_type, entity_id, level_to, why)

    return alert_id


async def _dispatch_channels(
    session,
    tenant_id: str,
    alert_id: str,
    entity_type: str,
    entity_id: str,
    level_to: str,
    why: dict,
) -> None:
    """Fire webhook and email. Failures are logged but do not block the alert."""
    from sqlalchemy import text

    # Load tenant webhook config (optional)
    row = await session.execute(
        text("SELECT webhook_url FROM tenants WHERE id = :tid::uuid"),
        {"tid": tenant_id},
    )
    tenant = row.mappings().one_or_none()
    webhook_url = (tenant or {}).get("webhook_url")

    if webhook_url:
        await _send_webhook(webhook_url, alert_id, entity_type, entity_id, level_to, why)

    await _send_email(tenant_id, alert_id, entity_type, entity_id, level_to)


async def _send_webhook(
    url: str, alert_id: str, entity_type: str, entity_id: str, level_to: str, why: dict
) -> None:
    try:
        import httpx

        payload = {
            "alert_id": alert_id,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "level": level_to,
            "why": why,
        }
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
    except Exception as exc:
        log.warning("Webhook delivery failed for alert %s: %s", alert_id, exc)


async def _send_email(
    tenant_id: str, alert_id: str, entity_type: str, entity_id: str, level_to: str
) -> None:
    """Send email via Mailpit (dev) or SMTP_HOST (prod)."""
    try:
        from email.mime.text import MIMEText

        import aiosmtplib

        host = settings.smtp_host if hasattr(settings, "smtp_host") else "localhost"
        port = getattr(settings, "smtp_port", 1025)
        to_addr = getattr(settings, "alert_email", "alerts@localhost")

        msg = MIMEText(
            f"Alert {alert_id}\n"
            f"Tenant: {tenant_id}\n"
            f"Entity: {entity_type} {entity_id}\n"
            f"Level: {level_to}\n"
        )
        msg["Subject"] = f"[Meitaka] {level_to.upper()} alert — {entity_type}"
        msg["From"] = "meitaka-alerts@localhost"
        msg["To"] = to_addr

        await aiosmtplib.send(msg, hostname=host, port=port)
    except Exception as exc:
        log.warning("Email delivery failed for alert %s: %s", alert_id, exc)


_LEVELS = ["low", "medium", "high", "critical"]
