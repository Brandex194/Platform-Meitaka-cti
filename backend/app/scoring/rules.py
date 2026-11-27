"""ScoreRule versioning + audit log.

Every call to update_rule():
  1. Deactivates the current active rule (is_active → False)
  2. Inserts a new version row
  3. Writes an audit_log entry
  4. Publishes a recalc message on correlation-events

The score_rules table lives in the GLOBAL schema (no RLS) so the
Super Admin can manage it without a tenant context.
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any

import redis
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.pipeline.enrich import CORR_STREAM

log = logging.getLogger(__name__)

# Default initial coefficients — stored in DB, not in code at runtime
DEFAULT_PARAMS: dict[str, Any] = {
    "s_base_weights": {"severity": 0.5, "confidence": 0.3, "recency": 0.2},
    "e_exposure_floor": 0.2,
    "i_impact": {"base": 0.4, "range": 0.6, "scale": 4},
    "r_asset_cap": 0.15,
    "r_asset_other_coeff": 0.05,
    "betas": {"infrastructure": 0.40, "leak": 0.30, "phishing": 0.20, "reputation": 0.10},
    "floors": {"kev_confirmed": 0.40, "kev_ransomware_internet": 0.70},
    "thresholds": {"medium": 0.2, "high": 0.4, "critical": 0.7},
    "hysteresis": 0.05,
}


async def get_active_rule(session: AsyncSession) -> dict:
    row = await session.execute(
        text("SELECT id, version, params FROM score_rules WHERE is_active = true ORDER BY version DESC LIMIT 1")
    )
    r = row.mappings().one_or_none()
    if r is None:
        return {"version": 0, "params": DEFAULT_PARAMS}
    return {"id": str(r["id"]), "version": r["version"], "params": r["params"]}


async def update_rule(
    session: AsyncSession,
    new_params: dict,
    changed_by: str,
    reason: str,
) -> dict:
    """Create a new version and trigger recalculation."""
    now = datetime.now(timezone.utc)

    # Deactivate current
    await session.execute(
        text("UPDATE score_rules SET is_active = false WHERE is_active = true")
    )

    # Get next version number
    row = await session.execute(text("SELECT coalesce(max(version), 0) + 1 AS v FROM score_rules"))
    next_version: int = row.scalar()

    # Insert new version
    result = await session.execute(
        text("""
            INSERT INTO score_rules (version, params, is_active, created_at, created_by, change_reason)
            VALUES (:v, :p::jsonb, true, :ts, :by, :reason)
            RETURNING id
        """),
        {
            "v": next_version,
            "p": json.dumps(new_params),
            "ts": now,
            "by": changed_by,
            "reason": reason,
        },
    )
    new_id = str(result.scalar())

    # Audit log
    await session.execute(
        text("""
            INSERT INTO audit_log (actor_sub, action, resource_type, resource_id, detail, created_at)
            VALUES (:sub, 'score_rule.update', 'score_rule', :rid, :detail::jsonb, :ts)
        """),
        {
            "sub": changed_by,
            "rid": new_id,
            "detail": json.dumps({"version": next_version, "reason": reason}),
            "ts": now,
        },
    )

    await session.commit()

    # Trigger full recalculation
    r = redis.from_url(str(settings.redis_url), decode_responses=True)
    r.xadd(CORR_STREAM, {"event": "score_rule_updated", "version": str(next_version)})

    log.info("ScoreRule updated to version %d by %s", next_version, changed_by)
    return {"id": new_id, "version": next_version}
