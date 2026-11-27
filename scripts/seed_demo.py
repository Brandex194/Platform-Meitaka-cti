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

DATABASE_URL = os.environ["DATABASE_URL"]

TENANTS = [
    {"id": "11111111-0000-0000-0000-000000000001", "name": "ACME Corp",        "slug": "acme",    "is_demo": True},
    {"id": "11111111-0000-0000-0000-000000000002", "name": "Beta Finance",     "slug": "beta",    "is_demo": True},
    {"id": "11111111-0000-0000-0000-000000000003", "name": "Gamma Healthcare", "slug": "gamma",   "is_demo": True},
    {"id": "11111111-0000-0000-0000-000000000004", "name": "Delta Energy",     "slug": "delta",   "is_demo": True},
    {"id": "11111111-0000-0000-0000-000000000005", "name": "Epsilon Retail",   "slug": "epsilon", "is_demo": True},
]

USERS = [
    {"id": "aaaaaaaa-0000-0000-0000-000000000001", "keycloak_sub": "aaaaaaaa-0000-0000-0000-000000000001",
     "email": "super@meitaka.demo",    "tenant_id": None,                                    "role": "super_admin"},
    {"id": "aaaaaaaa-0000-0000-0000-000000000002", "keycloak_sub": "aaaaaaaa-0000-0000-0000-000000000002",
     "email": "admin@acme.demo",       "tenant_id": "11111111-0000-0000-0000-000000000001",  "role": "tenant_admin"},
    {"id": "aaaaaaaa-0000-0000-0000-000000000003", "keycloak_sub": "aaaaaaaa-0000-0000-0000-000000000003",
     "email": "analyst@acme.demo",     "tenant_id": "11111111-0000-0000-0000-000000000001",  "role": "analyst"},
    {"id": "aaaaaaaa-0000-0000-0000-000000000004", "keycloak_sub": "aaaaaaaa-0000-0000-0000-000000000004",
     "email": "viewer@acme.demo",      "tenant_id": "11111111-0000-0000-0000-000000000001",  "role": "viewer"},
    {"id": "aaaaaaaa-0000-0000-0000-000000000005", "keycloak_sub": "aaaaaaaa-0000-0000-0000-000000000005",
     "email": "api@acme.demo",         "tenant_id": "11111111-0000-0000-0000-000000000001",  "role": "api_user"},
]

ASSETS = [
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "hostname": "prod-web-01.acme.local",  "ip_address": "10.1.1.10", "asset_type": "server"},
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "hostname": "prod-db-01.acme.local",   "ip_address": "10.1.1.20", "asset_type": "server"},
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000002",
     "hostname": "finance-app.beta.local",  "ip_address": "10.2.1.10", "asset_type": "server"},
]

IOCS = [
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "ioc_type": "ip",     "value": "1.2.3.4",             "source": "threatfox",
     "source_url": "https://threatfox.abuse.ch/ioc/1/",    "retrieved_at": "2024-01-01T00:00:00Z"},
    {"id": str(uuid.uuid4()), "tenant_id": "11111111-0000-0000-0000-000000000001",
     "ioc_type": "domain", "value": "malware.example.com", "source": "urlhaus",
     "source_url": "https://urlhaus.abuse.ch/host/malware.example.com/", "retrieved_at": "2024-01-01T00:00:00Z"},
]


async def seed():
    engine = create_async_engine(DATABASE_URL, echo=False)
    async with engine.begin() as conn:
        await conn.execute(text("SET ROLE owner"))

        for t in TENANTS:
            await conn.execute(text(
                "INSERT INTO tenants (id, name, slug, is_demo) "
                "VALUES (:id::uuid, :name, :slug, :is_demo) ON CONFLICT DO NOTHING"
            ), t)

        for u in USERS:
            await conn.execute(text(
                "INSERT INTO users (id, keycloak_sub, email, tenant_id, role) "
                "VALUES (:id::uuid, :keycloak_sub, :email, :tenant_id::uuid, :role) ON CONFLICT DO NOTHING"
            ), u)

        for a in ASSETS:
            await conn.execute(text(
                "INSERT INTO assets (id, tenant_id, hostname, ip_address, asset_type) "
                "VALUES (:id::uuid, :tenant_id::uuid, :hostname, :ip_address, :asset_type) ON CONFLICT DO NOTHING"
            ), a)

        for ioc in IOCS:
            await conn.execute(text(
                "INSERT INTO iocs (id, tenant_id, ioc_type, value, source, source_url, retrieved_at) "
                "VALUES (:id::uuid, :tenant_id::uuid, :ioc_type, :value, :source, :source_url, :retrieved_at::timestamptz) "
                "ON CONFLICT DO NOTHING"
            ), ioc)

    await engine.dispose()
    print("Seed complete.")


asyncio.run(seed())
