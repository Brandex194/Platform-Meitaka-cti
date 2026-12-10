"""Idempotency guard via processed_events table.

An event_id is a stable hash of the collector + type + normalised value.
A duplicate insert is a no-op (ON CONFLICT DO NOTHING).
"""

import hashlib

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


def make_event_id(source: str, obs_type: str, value: str) -> str:
    return hashlib.sha256(f"{source}:{obs_type}:{value}".encode()).hexdigest()


async def is_already_processed(session: AsyncSession, event_id: str) -> bool:
    row = await session.execute(
        text("SELECT 1 FROM processed_events WHERE event_id = :eid"),
        {"eid": event_id},
    )
    return row.one_or_none() is not None


async def mark_processed(session: AsyncSession, event_id: str) -> bool:
    """Insert event_id. Returns True if newly inserted, False if already present.

    Uses ON CONFLICT DO NOTHING so a duplicate never aborts the transaction;
    any other database error propagates instead of being mistaken for a duplicate.
    """
    result = await session.execute(
        text(
            "INSERT INTO processed_events (event_id) VALUES (:eid) "
            "ON CONFLICT (event_id) DO NOTHING RETURNING 1"
        ),
        {"eid": event_id},
    )
    return result.first() is not None
