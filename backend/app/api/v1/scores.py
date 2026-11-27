"""Score endpoints: get asset/tenant score, why explanation, ScoreRule management."""
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import text

from app.core.rbac import get_tenant_session, require_roles
from app.scoring.compute import compute_asset_score
from app.scoring.rules import get_active_rule, update_rule

router = APIRouter(tags=["scores"])


class ScoreRuleUpdate(BaseModel):
    params: dict
    reason: str


@router.get("/assets/{asset_id}/score")
async def get_asset_score(
    asset_id: uuid.UUID,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    result = await compute_asset_score(session, str(user.effective_tenant_id), str(asset_id))
    return result


@router.get("/score-rules/active")
async def get_active_score_rule(
    deps=Depends(get_tenant_session),
):
    session, _user = deps
    return await get_active_rule(session)


@router.put("/score-rules", status_code=200, dependencies=[Depends(require_roles("super_admin"))])
async def put_score_rule(
    body: ScoreRuleUpdate,
    deps=Depends(get_tenant_session),
):
    session, user = deps
    return await update_rule(session, body.params, changed_by=user.sub, reason=body.reason)


@router.get("/alerts", response_model=list[dict])
async def list_alerts(
    deps=Depends(get_tenant_session),
):
    session, _user = deps
    rows = await session.execute(
        text("SELECT * FROM alerts ORDER BY created_at DESC LIMIT 100")
    )
    return [dict(r) for r in rows.mappings()]
