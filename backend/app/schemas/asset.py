import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Reachability = Literal["internet", "dmz", "internal"]


class AssetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    hostname: str | None = None
    ip_address: str | None = None
    reachability: Reachability = "internal"
    criticality: int = Field(3, ge=1, le=5)


class AssetRead(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str
    hostname: str | None
    ip_address: str | None
    reachability: str
    criticality: int
    origin: str
    created_at: datetime | None

    model_config = {"from_attributes": True}


class AssetUpdate(BaseModel):
    name: str | None = None
    hostname: str | None = None
    ip_address: str | None = None
    reachability: Reachability | None = None
    criticality: int | None = Field(None, ge=1, le=5)
