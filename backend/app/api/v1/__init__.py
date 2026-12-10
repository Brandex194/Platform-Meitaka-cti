from fastapi import APIRouter

from app.api.v1.actors import router as actors_router
from app.api.v1.arsenal import router as arsenal_router
from app.api.v1.assets import router as assets_router
from app.api.v1.attack import router as attack_router
from app.api.v1.audit import router as audit_router
from app.api.v1.cases import router as cases_router
from app.api.v1.collectors import router as collectors_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.exposure import router as exposure_router
from app.api.v1.graph import router as graph_router
from app.api.v1.health import router as health_router
from app.api.v1.intel_reports import router as intel_reports_router
from app.api.v1.reports import router as reports_router
from app.api.v1.scores import router as scores_router
from app.api.v1.sightings import router as sightings_router
from app.api.v1.software import router as software_router
from app.api.v1.tenants import router as tenants_router
from app.api.v1.victimology import router as victimology_router

router = APIRouter()
router.include_router(health_router, tags=["health"])
router.include_router(tenants_router)
router.include_router(assets_router)
router.include_router(audit_router)
router.include_router(collectors_router)
router.include_router(software_router)
router.include_router(scores_router)
router.include_router(dashboard_router)
router.include_router(exposure_router)
router.include_router(cases_router)
router.include_router(reports_router)
router.include_router(attack_router)
router.include_router(arsenal_router)
router.include_router(sightings_router)
router.include_router(victimology_router)
router.include_router(actors_router)
router.include_router(intel_reports_router)
router.include_router(graph_router)
