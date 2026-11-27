"""Idempotency guard via processed_events table.

An event_id is a stable hash of the collector + type + normalised value.
Inserting a duplicate raises a unique-constraint violation which we catch.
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
    """Insert event_id. Returns False if already present (duplicate)."""
    try:
        await session.execute(
            text("INSERT INTO processed_events (event_id) VALUES (:eid)"),
            {"eid": event_id},
        )
        return True
    except Exception:
        return False
