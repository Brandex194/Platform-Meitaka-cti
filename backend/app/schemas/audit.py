import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel


class AuditLogRead(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID | None
    actor_id: str | None
    action: str | None
    entity_type: str | None
    entity_id: uuid.UUID | None
    metadata: Any
    created_at: datetime

    model_config = {"from_attributes": True}
