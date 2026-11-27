"""Exposure Intelligence API.

POST /exposure/analyze   — analyst or tenant_admin; starts background analysis
GET  /exposure/jobs/{id} — poll job status (all authenticated users)
GET  /exposure/last      — viewer-safe: last completed result for the tenant
"""
from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.rbac import get_tenant_session, require_tenant_roles

router = APIRouter(tags=["exposure"])


def _redis():
    from app.workers.celery_app import celery
    return celery.backend.client


@router.post("/exposure/analyze", status_code=status.HTTP_202_ACCEPTED)
async def start_exposure_analysis(
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    """Launch exposure analysis for the caller's tenant. Returns job_id immediately."""
    _, user = deps
    tenant_id = user.effective_tenant_id
    if not tenant_id:
        raise HTTPException(status_code=400, detail="No tenant in context")

    job_id = str(uuid.uuid4())
    redis = _redis()
    redis.set(
        f"exposure:job:{job_id}",
        json.dumps({"job_id": job_id, "tenant_id": tenant_id, "status": "queued"}),
        ex=86400,
    )

    from app.workers.tasks import analyze_exposure
    analyze_exposure.delay(job_id, tenant_id)

    return {"job_id": job_id, "status": "queued"}


@router.get("/exposure/jobs/{job_id}")
async def get_job_status(job_id: str, deps=Depends(get_tenant_session)):
    """Poll job state. Any authenticated user may poll; tenant isolation enforced."""
    _, user = deps
    redis = _redis()
    raw = redis.get(f"exposure:job:{job_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="Job not found")

    data = json.loads(raw)

    # Tenant isolation: analyst of tenant A must not read tenant B result
    if user.effective_tenant_id and data.get("tenant_id") != user.effective_tenant_id:
        # super_admin may read any job
        if "super_admin" not in (user.roles or []):
            raise HTTPException(status_code=403, detail="Not your job")

    return data


@router.get("/exposure/last")
async def get_last_result(deps=Depends(get_tenant_session)):
    """Return the most recent completed analysis for the caller's tenant.
    Safe for Viewer role — does not start any computation.
    """
    _, user = deps
    tenant_id = user.effective_tenant_id
    if not tenant_id:
        raise HTTPException(status_code=400, detail="No tenant in context")

    redis = _redis()
    raw = redis.get(f"exposure:last:{tenant_id}")
    if raw is None:
        raise HTTPException(status_code=404, detail="No completed analysis yet")

    return json.loads(raw)
