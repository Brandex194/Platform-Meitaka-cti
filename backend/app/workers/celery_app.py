from celery import Celery

from app.core.config import settings

celery = Celery(
    "meitaka",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.workers.tasks"],
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    beat_schedule={
        "kev-daily": {"task": "collectors.run", "schedule": 86400, "args": ["kev"]},
        "nvd-every-4h": {"task": "collectors.run", "schedule": 14400, "args": ["nvd"]},
        "epss-daily": {"task": "collectors.run", "schedule": 86400, "args": ["epss"]},
        "attack-weekly": {"task": "collectors.run", "schedule": 604800, "args": ["attack"]},
        "urlhaus-every-2h": {"task": "collectors.run", "schedule": 7200, "args": ["urlhaus"]},
        "threatfox-every-3h": {"task": "collectors.run", "schedule": 10800, "args": ["threatfox"]},
        "phishunt-every-4h": {"task": "collectors.run", "schedule": 14400, "args": ["phishunt"]},
        "ransomware-every-6h": {
            "task": "collectors.run",
            "schedule": 21600,
            "args": ["ransomware_live"],
        },
        "lookalike-daily": {"task": "collectors.run", "schedule": 86400, "args": ["lookalike"]},
        "pipeline-consume": {"task": "pipeline.consume", "schedule": 60},
        "pipeline-enrich": {"task": "pipeline.enrich", "schedule": 120},
    },
)
