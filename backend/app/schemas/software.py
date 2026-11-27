import uuid
from pydantic import BaseModel


class AssetSoftwareCreate(BaseModel):
    cpe: str           # CPE 2.3 string from NVD dictionary (guided input only)
    version: str | None = None
    software_name: str | None = None


class AssetSoftwareRead(BaseModel):
    id: uuid.UUID
    asset_id: uuid.UUID
    tenant_id: uuid.UUID
    cpe: str | None
    version: str | None
    software_name: str | None

    model_config = {"from_attributes": True}


class CpeSuggestion(BaseModel):
    cpe23: str
    title: str
