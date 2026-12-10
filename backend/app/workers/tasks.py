"""Celery tasks — one per collector + pipeline consumer."""

import asyncio
import logging

from app.workers.celery_app import celery

log = logging.getLogger(__name__)


def _run(coro):
    return asyncio.get_event_loop().run_until_complete(coro)


def _load_keys(collector_name: str) -> dict:
    """Fetch decrypted keys for a collector from DB."""
    from sqlalchemy import text

    from app.core.crypto import decrypt
    from app.db.session import AsyncSessionLocal

    async def _fetch():
        async with AsyncSessionLocal() as s:
            rows = await s.execute(
                text("SELECT key_name, encrypted_value FROM collector_configs WHERE name = :n"),
                {"n": collector_name},
            )
            return {r.key_name: decrypt(r.encrypted_value) for r in rows}

    try:
        return _run(_fetch())
    except Exception:
        return {}


@celery.task(name="collectors.run", bind=True, max_retries=3)
def run_collector(self, collector_name: str) -> str:
    import app.collectors.attack  # noqa: F401
    import app.collectors.epss  # noqa: F401
    import app.collectors.hibp  # noqa: F401

    # import all collectors to populate registry
    import app.collectors.kev  # noqa: F401
    import app.collectors.lookalike  # noqa: F401
    import app.collectors.nvd  # noqa: F401
    import app.collectors.phishunt  # noqa: F401
    import app.collectors.ransomware_live  # noqa: F401
    import app.collectors.threatfox  # noqa: F401
    import app.collectors.urlhaus  # noqa: F401
    from app.collectors import base

    collector = base.get(collector_name)
    if collector is None:
        return f"unknown collector: {collector_name}"

    keys = _load_keys(collector_name)
    if not collector.is_enabled(keys):
        missing = collector.missing_keys(keys)
        return f"disabled (missing keys: {missing})"

    try:
        _run(collector.collect(keys))
        return "ok"
    except Exception as exc:
        log.exception("Collector %s failed", collector_name)
        raise self.retry(exc=exc, countdown=60) from exc


@celery.task(name="pipeline.consume")
def consume_pipeline() -> int:
    from app.pipeline.consumer import consume_batch

    return _run(consume_batch(count=500))


@celery.task(name="pipeline.enrich")
def consume_enrichment() -> int:
    from app.pipeline.enrich import consume_enriched_batch

    return _run(consume_enriched_batch(count=200))


@celery.task(name="exposure.analyze", bind=True, max_retries=1)
def analyze_exposure(self, job_id: str, tenant_id: str) -> dict:
    """Full exposure analysis. Stores state in Redis; never raises to Celery on failure."""
    import json
    import time

    from app.db.rls import set_tenant
    from app.db.session import AsyncSessionLocal
    from app.exposure.analyze import run_exposure
    from app.workers.celery_app import celery as _celery

    redis = _celery.backend.client

    def _set(status: str, **extra):
        payload = {"job_id": job_id, "tenant_id": tenant_id, "status": status, **extra}
        redis.set(f"exposure:job:{job_id}", json.dumps(payload), ex=86400)
        if status == "completed":
            redis.set(f"exposure:last:{tenant_id}", json.dumps(payload), ex=86400)

    _set("running", started_at=time.time())

    async def _run_async():
        async with AsyncSessionLocal() as session:
            await set_tenant(session, tenant_id)
            return await run_exposure(session, tenant_id)

    try:
        result = _run(_run_async())
        _set("completed", result=result, completed_at=time.time())
        return result
    except Exception as exc:
        log.exception("Exposure analysis failed for tenant %s", tenant_id)
        _set("failed", error=str(exc))
        return {"error": str(exc)}


@celery.task(name="scoring.recalculate_tenant", bind=True, max_retries=2)
def recalculate_tenant_scores(self, tenant_id: str) -> dict:
    from app.db.rls import set_tenant
    from app.db.session import AsyncSessionLocal
    from app.scoring.compute import recalculate_all_assets

    async def _run_async():
        async with AsyncSessionLocal() as session:
            await set_tenant(session, tenant_id)
            return await recalculate_all_assets(session, tenant_id)

    try:
        return _run(_run_async())
    except Exception as exc:
        log.exception("Score recalculation failed for tenant %s", tenant_id)
        raise self.retry(exc=exc, countdown=30) from exc
