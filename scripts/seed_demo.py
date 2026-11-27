"""
Idempotent demo seed.  Run via:
  docker compose exec backend python -I scripts/seed_demo.py
All INSERTs use ON CONFLICT DO NOTHING — safe to re-run.
"""
import asyncio
import os
import uuid

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

DATABASE_URL = os.environ.get("DATABASE_OWNER_URL") or os.environ["DATABASE_URL"]

TENANTS = [
    {"id": "11111111-0000-0000-0000-000000000001", "name": "ACME Corp",        "slug": "acme"},
    {"id": "11111111-0000-0000-0000-000000000002", "name": "Beta Finance",     "slug": "beta"},
    {"id": "11111111-0000-0000-0000-000000000003", "name": "Gamma Healthcare", "slug": "gamma"},
    {"id": "11111111-0000-0000-0000-000000000004", "name": "Delta Energy",     "slug": "delta"},
    {"id": "11111111-0000-0000-0000-000000000005", "name": "Epsilon Retail",   "slug": "epsilon"},
]

ASSETS = [
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "name": "prod-web-01", "hostname": "prod-web-01.acme.local", "ip_address": "10.1.1.10"},
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "name": "prod-db-01",  "hostname": "prod-db-01.acme.local",  "ip_address": "10.1.1.20"},
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000002",
     "name": "finance-app", "hostname": "finance-app.beta.local", "ip_address": "10.2.1.10"},
]

PUBLIC_IOCS = [
    {"id": str(uuid.uuid4()), "ioc_type": "ip",     "normalized_value": "1.2.3.4"},
    {"id": str(uuid.uuid4()), "ioc_type": "domain", "normalized_value": "malware.example.com"},
]


async def seed():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        for t in TENANTS:
            await conn.execute(text(
                "INSERT INTO tenants (id, name, slug) "
                "VALUES (:id, :name, :slug) ON CONFLICT DO NOTHING"
            ), t)

        for a in ASSETS:
            await conn.execute(text(
                "INSERT INTO assets (id, tenant_id, name, hostname, ip_address) "
                "VALUES (:id, :tenant_id, :name, :hostname, :ip_address) ON CONFLICT DO NOTHING"
            ), a)

        for ioc in PUBLIC_IOCS:
            await conn.execute(text(
                "INSERT INTO public_iocs (id, ioc_type, normalized_value) "
                "VALUES (:id, :ioc_type, :normalized_value) ON CONFLICT DO NOTHING"
            ), ioc)

    await engine.dispose()
    print("Seed complete.")


asyncio.run(seed())
