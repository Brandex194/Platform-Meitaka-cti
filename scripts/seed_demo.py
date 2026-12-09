"""
Idempotent demo seed.  Run via:
  docker compose exec backend python -I scripts/seed_demo.py
All INSERTs use ON CONFLICT DO NOTHING â€” safe to re-run.
"""
import asyncio
import os
from datetime import datetime, timezone, timedelta

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

DATABASE_URL = os.environ.get("DATABASE_OWNER_URL") or os.environ["DATABASE_URL"]

NOW = datetime.now(timezone.utc)

TENANTS = [
    {"id": "00000000-0000-0000-0000-000000000001", "name": "ACME Corp",        "slug": "acme"},
    {"id": "11111111-0000-0000-0000-000000000002", "name": "Beta Finance",     "slug": "beta"},
    {"id": "11111111-0000-0000-0000-000000000003", "name": "Gamma Healthcare", "slug": "gamma"},
    {"id": "11111111-0000-0000-0000-000000000004", "name": "Delta Energy",     "slug": "delta"},
    {"id": "11111111-0000-0000-0000-000000000005", "name": "Epsilon Retail",   "slug": "epsilon"},
]

ASSETS = [
    {"id": "aaaaaaaa-0000-0000-0000-000000000001", "tenant_id": "00000000-0000-0000-0000-000000000001",
     "name": "prod-web-01", "hostname": "prod-web-01.acme.local",   "ip_address": "10.1.1.10",
     "reachability": "internet", "criticality": 4},
    {"id": "aaaaaaaa-0000-0000-0000-000000000002", "tenant_id": "00000000-0000-0000-0000-000000000001",
     "name": "prod-db-01",  "hostname": "prod-db-01.acme.local",    "ip_address": "10.1.1.20",
     "reachability": "internal", "criticality": 5},
    {"id": "aaaaaaaa-0000-0000-0000-000000000003", "tenant_id": "11111111-0000-0000-0000-000000000002",
     "name": "finance-app", "hostname": "finance-app.beta.local",   "ip_address": "10.2.1.10",
     "reachability": "internet", "criticality": 5},
    {"id": "aaaaaaaa-0000-0000-0000-000000000004", "tenant_id": "11111111-0000-0000-0000-000000000002",
     "name": "auth-proxy",  "hostname": "auth-proxy.beta.local",    "ip_address": "10.2.1.20",
     "reachability": "internet", "criticality": 4},
    {"id": "aaaaaaaa-0000-0000-0000-000000000005", "tenant_id": "11111111-0000-0000-0000-000000000003",
     "name": "ehr-server",  "hostname": "ehr-server.gamma.local",   "ip_address": "10.3.1.10",
     "reachability": "internal", "criticality": 5},
]

PUBLIC_IOCS = [
    {"id": "cccccccc-0000-0000-0000-000000000001", "ioc_type": "ip",     "normalized_value": "1.2.3.4"},
    {"id": "cccccccc-0000-0000-0000-000000000002", "ioc_type": "domain", "normalized_value": "malware.example.com"},
    {"id": "cccccccc-0000-0000-0000-000000000003", "ioc_type": "ip",     "normalized_value": "5.6.7.8"},
]

RANSOMWARE_POSTS = [
    {"id": "bbbbbbbb-0000-0000-0000-000000000001", "group_name": "LockBit",  "victim_name": "Acme Industries",  "victim_sector": "Manufacturing", "source_url": "https://example.com/1",  "retrieved_at": NOW - timedelta(days=2),  "published_at": NOW - timedelta(days=2)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000002", "group_name": "LockBit",  "victim_name": "Beta Holdings",    "victim_sector": "Finance",       "source_url": "https://example.com/2",  "retrieved_at": NOW - timedelta(days=4),  "published_at": NOW - timedelta(days=4)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000003", "group_name": "LockBit",  "victim_name": "Gamma Medical",    "victim_sector": "Healthcare",    "source_url": "https://example.com/3",  "retrieved_at": NOW - timedelta(days=6),  "published_at": NOW - timedelta(days=6)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000004", "group_name": "LockBit",  "victim_name": "Delta Power",      "victim_sector": "Energy",        "source_url": "https://example.com/4",  "retrieved_at": NOW - timedelta(days=8),  "published_at": NOW - timedelta(days=8)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000005", "group_name": "LockBit",  "victim_name": "Epsilon Shop",     "victim_sector": "Retail",        "source_url": "https://example.com/5",  "retrieved_at": NOW - timedelta(days=10), "published_at": NOW - timedelta(days=10)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000006", "group_name": "BlackCat", "victim_name": "Alpha Logistics",  "victim_sector": "Transportation","source_url": "https://example.com/6",  "retrieved_at": NOW - timedelta(days=1),  "published_at": NOW - timedelta(days=1)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000007", "group_name": "BlackCat", "victim_name": "Zeta Insurance",   "victim_sector": "Finance",       "source_url": "https://example.com/7",  "retrieved_at": NOW - timedelta(days=3),  "published_at": NOW - timedelta(days=3)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000008", "group_name": "BlackCat", "victim_name": "Theta Bank",       "victim_sector": "Finance",       "source_url": "https://example.com/8",  "retrieved_at": NOW - timedelta(days=5),  "published_at": NOW - timedelta(days=5)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000009", "group_name": "BlackCat", "victim_name": "Iota Pharma",      "victim_sector": "Healthcare",    "source_url": "https://example.com/9",  "retrieved_at": NOW - timedelta(days=7),  "published_at": NOW - timedelta(days=7)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000010", "group_name": "BlackCat", "victim_name": "Kappa Tech",       "victim_sector": "Technology",    "source_url": "https://example.com/10", "retrieved_at": NOW - timedelta(days=9),  "published_at": NOW - timedelta(days=9)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000011", "group_name": "Clop",     "victim_name": "Lambda Legal",     "victim_sector": "Legal",         "source_url": "https://example.com/11", "retrieved_at": NOW - timedelta(days=1),  "published_at": NOW - timedelta(days=1)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000012", "group_name": "Clop",     "victim_name": "Mu University",    "victim_sector": "Education",     "source_url": "https://example.com/12", "retrieved_at": NOW - timedelta(days=3),  "published_at": NOW - timedelta(days=3)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000013", "group_name": "Clop",     "victim_name": "Nu Government",    "victim_sector": "Government",    "source_url": "https://example.com/13", "retrieved_at": NOW - timedelta(days=5),  "published_at": NOW - timedelta(days=5)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000014", "group_name": "Clop",     "victim_name": "Xi Shipping",      "victim_sector": "Transportation","source_url": "https://example.com/14", "retrieved_at": NOW - timedelta(days=7),  "published_at": NOW - timedelta(days=7)},
    {"id": "bbbbbbbb-0000-0000-0000-000000000015", "group_name": "Clop",     "victim_name": "Omicron Oil",      "victim_sector": "Energy",        "source_url": "https://example.com/15", "retrieved_at": NOW - timedelta(days=11), "published_at": NOW - timedelta(days=11)},
]

VULNERABILITIES = [
    {"id": "dddddddd-0000-0000-0000-000000000001", "cve_id": "CVE-2024-1234", "cvss_base_score": 9.8, "source_url": "https://nvd.nist.gov/vuln/detail/CVE-2024-1234", "retrieved_at": NOW - timedelta(days=5)},
    {"id": "dddddddd-0000-0000-0000-000000000002", "cve_id": "CVE-2024-5678", "cvss_base_score": 8.5, "source_url": "https://nvd.nist.gov/vuln/detail/CVE-2024-5678", "retrieved_at": NOW - timedelta(days=3)},
    {"id": "dddddddd-0000-0000-0000-000000000003", "cve_id": "CVE-2023-9999", "cvss_base_score": 9.1, "source_url": "https://nvd.nist.gov/vuln/detail/CVE-2023-9999", "retrieved_at": NOW - timedelta(days=10)},
    {"id": "dddddddd-0000-0000-0000-000000000004", "cve_id": "CVE-2024-0001", "cvss_base_score": 7.5, "source_url": "https://nvd.nist.gov/vuln/detail/CVE-2024-0001", "retrieved_at": NOW - timedelta(days=1)},
    {"id": "dddddddd-0000-0000-0000-000000000005", "cve_id": "CVE-2023-4444", "cvss_base_score": 8.8, "source_url": "https://nvd.nist.gov/vuln/detail/CVE-2023-4444", "retrieved_at": NOW - timedelta(days=20)},
]

KEV_ENTRIES = [
    {"cve_id": "CVE-2024-1234", "known_ransomware_campaign_use": "Yes", "date_added": (NOW - timedelta(days=4)).date(), "source_url": "https://www.cisa.gov/kev", "retrieved_at": NOW - timedelta(days=4)},
    {"cve_id": "CVE-2024-5678", "known_ransomware_campaign_use": "No",  "date_added": (NOW - timedelta(days=2)).date(), "source_url": "https://www.cisa.gov/kev", "retrieved_at": NOW - timedelta(days=2)},
    {"cve_id": "CVE-2023-9999", "known_ransomware_campaign_use": "Yes", "date_added": (NOW - timedelta(days=9)).date(), "source_url": "https://www.cisa.gov/kev", "retrieved_at": NOW - timedelta(days=9)},
]

EPSS_SCORES = [
    {"cve_id": "CVE-2024-1234", "score": 0.95, "percentile": 0.99, "retrieved_at": NOW - timedelta(days=1)},
    {"cve_id": "CVE-2024-5678", "score": 0.82, "percentile": 0.97, "retrieved_at": NOW - timedelta(days=1)},
    {"cve_id": "CVE-2023-9999", "score": 0.76, "percentile": 0.95, "retrieved_at": NOW - timedelta(days=1)},
    {"cve_id": "CVE-2024-0001", "score": 0.71, "percentile": 0.93, "retrieved_at": NOW - timedelta(days=1)},
    {"cve_id": "CVE-2023-4444", "score": 0.68, "percentile": 0.90, "retrieved_at": NOW - timedelta(days=1)},
]

SCORES = [
    {"id": "eeeeeeee-0000-0000-0000-000000000001", "tenant_id": "00000000-0000-0000-0000-000000000001", "entity_type": "asset", "entity_id": "aaaaaaaa-0000-0000-0000-000000000001", "score": 85.0, "level": "critical", "effective_level": "critical"},
    {"id": "eeeeeeee-0000-0000-0000-000000000002", "tenant_id": "00000000-0000-0000-0000-000000000001", "entity_type": "asset", "entity_id": "aaaaaaaa-0000-0000-0000-000000000002", "score": 72.0, "level": "high",     "effective_level": "high"},
    {"id": "eeeeeeee-0000-0000-0000-000000000003", "tenant_id": "11111111-0000-0000-0000-000000000002", "entity_type": "asset", "entity_id": "aaaaaaaa-0000-0000-0000-000000000003", "score": 91.0, "level": "critical", "effective_level": "critical"},
    {"id": "eeeeeeee-0000-0000-0000-000000000004", "tenant_id": "11111111-0000-0000-0000-000000000002", "entity_type": "asset", "entity_id": "aaaaaaaa-0000-0000-0000-000000000004", "score": 60.0, "level": "high",     "effective_level": "high"},
    {"id": "eeeeeeee-0000-0000-0000-000000000005", "tenant_id": "11111111-0000-0000-0000-000000000003", "entity_type": "asset", "entity_id": "aaaaaaaa-0000-0000-0000-000000000005", "score": 78.0, "level": "critical", "effective_level": "critical"},
]

FINDINGS = [
    {"id": "ffffffff-0000-0000-0000-000000000001", "tenant_id": "00000000-0000-0000-0000-000000000001", "asset_id": "aaaaaaaa-0000-0000-0000-000000000001", "finding_type": "ioc", "sources": '[{"type":"ip","value":"1.2.3.4","feed":"threatfox"}]',              "level": "high",     "created_at": NOW - timedelta(hours=5)},
    {"id": "ffffffff-0000-0000-0000-000000000002", "tenant_id": "00000000-0000-0000-0000-000000000001", "asset_id": "aaaaaaaa-0000-0000-0000-000000000002", "finding_type": "ioc", "sources": '[{"type":"domain","value":"malware.example.com","feed":"urlhaus"}]', "level": "critical", "created_at": NOW - timedelta(hours=2)},
    {"id": "ffffffff-0000-0000-0000-000000000003", "tenant_id": "11111111-0000-0000-0000-000000000002", "asset_id": "aaaaaaaa-0000-0000-0000-000000000003", "finding_type": "ioc", "sources": '[{"type":"ip","value":"5.6.7.8","feed":"threatfox"}]',               "level": "medium",   "created_at": NOW - timedelta(hours=10)},
    {"id": "ffffffff-0000-0000-0000-000000000004", "tenant_id": "11111111-0000-0000-0000-000000000002", "asset_id": "aaaaaaaa-0000-0000-0000-000000000004", "finding_type": "ioc", "sources": '[{"type":"domain","value":"malware.example.com","feed":"urlhaus"}]', "level": "high",     "created_at": NOW - timedelta(hours=18)},
    {"id": "ffffffff-0000-0000-0000-000000000005", "tenant_id": "11111111-0000-0000-0000-000000000003", "asset_id": "aaaaaaaa-0000-0000-0000-000000000005", "finding_type": "ioc", "sources": '[{"type":"ip","value":"1.2.3.4","feed":"threatfox"}]',               "level": "critical", "created_at": NOW - timedelta(hours=1)},
]

CASES = [
    {"id": "ca000000-0000-0000-0000-000000000001", "tenant_id": "00000000-0000-0000-0000-000000000001",
     "title": "Precursori ransomware rilevati su prod-web-01", "status": "open", "level": "critical",
     "description": "Comportamento C2 osservato su prod-web-01: connessioni verso IP noto ThreatFox. Possibile staging pre-ransomware.",
     "deadline_at": NOW + timedelta(hours=4), "created_at": NOW - timedelta(hours=3), "closed_at": None},
    {"id": "ca000000-0000-0000-0000-000000000002", "tenant_id": "00000000-0000-0000-0000-000000000001",
     "title": "Lateral movement sospetto — prod-db-01", "status": "in_progress", "level": "high",
     "description": "Tentativi di autenticazione anomali su prod-db-01. Pattern compatibile con pass-the-hash T1550.002.",
     "deadline_at": NOW + timedelta(hours=20), "created_at": NOW - timedelta(hours=10), "closed_at": None},
    {"id": "ca000000-0000-0000-0000-000000000003", "tenant_id": "11111111-0000-0000-0000-000000000002",
     "title": "IOC: traffico C2 da finance-app", "status": "open", "level": "critical",
     "description": "finance-app ha stabilito connessioni verso 5.6.7.8 (classificato ThreatFox: botnet C2). Richiede isolamento urgente.",
     "deadline_at": NOW + timedelta(hours=2), "created_at": NOW - timedelta(hours=1), "closed_at": None},
    {"id": "ca000000-0000-0000-0000-000000000004", "tenant_id": "11111111-0000-0000-0000-000000000003",
     "title": "Tentativo esfiltrazione dati — ehr-server", "status": "resolved", "level": "high",
     "description": "Tentativo di esfiltrazione via DNS tunneling bloccato dal firewall. Nessun dato compromesso confermato.",
     "deadline_at": NOW - timedelta(hours=5), "created_at": NOW - timedelta(hours=48), "closed_at": NOW - timedelta(hours=2)},
    {"id": "ca000000-0000-0000-0000-000000000005", "tenant_id": "11111111-0000-0000-0000-000000000002",
     "title": "Auth bypass tentativo — auth-proxy", "status": "closed", "level": "medium",
     "description": "Scansione automatizzata ha rilevato potenziale bypass su endpoint /auth/token. Verificato: falso positivo.",
     "deadline_at": NOW - timedelta(hours=20), "created_at": NOW - timedelta(hours=72), "closed_at": NOW - timedelta(hours=24)},
]

IOC_SIGHTINGS = [
    {"id": "51000000-0000-0000-0000-000000000001", "ioc_id": "cccccccc-0000-0000-0000-000000000001",
     "source": "threatfox", "source_url": "https://threatfox.abuse.ch/ioc/1", "retrieved_at": NOW - timedelta(hours=5), "confidence": 90},
    {"id": "51000000-0000-0000-0000-000000000002", "ioc_id": "cccccccc-0000-0000-0000-000000000002",
     "source": "urlhaus",   "source_url": "https://urlhaus.abuse.ch/url/2",  "retrieved_at": NOW - timedelta(hours=2), "confidence": 85},
    {"id": "51000000-0000-0000-0000-000000000003", "ioc_id": "cccccccc-0000-0000-0000-000000000003",
     "source": "threatfox", "source_url": "https://threatfox.abuse.ch/ioc/3", "retrieved_at": NOW - timedelta(hours=10), "confidence": 95},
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
                "INSERT INTO assets (id, tenant_id, name, hostname, ip_address, reachability, criticality) "
                "VALUES (:id, :tenant_id, :name, :hostname, :ip_address, :reachability, :criticality) "
                "ON CONFLICT (id) DO UPDATE SET reachability=EXCLUDED.reachability, criticality=EXCLUDED.criticality"
            ), a)

        for ioc in PUBLIC_IOCS:
            await conn.execute(text(
                "INSERT INTO public_iocs (id, ioc_type, normalized_value) "
                "VALUES (:id, :ioc_type, :normalized_value) ON CONFLICT DO NOTHING"
            ), ioc)

        for rw in RANSOMWARE_POSTS:
            await conn.execute(text(
                "INSERT INTO ransomware_posts (id, group_name, victim_name, victim_sector, source_url, retrieved_at, published_at) "
                "VALUES (:id, :group_name, :victim_name, :victim_sector, :source_url, :retrieved_at, :published_at) "
                "ON CONFLICT DO NOTHING"
            ), rw)

        for v in VULNERABILITIES:
            await conn.execute(text(
                "INSERT INTO vulnerabilities (id, cve_id, cvss_base_score, source_url, retrieved_at) "
                "VALUES (:id, :cve_id, :cvss_base_score, :source_url, :retrieved_at) ON CONFLICT DO NOTHING"
            ), v)

        for k in KEV_ENTRIES:
            await conn.execute(text(
                "INSERT INTO kev_entries (cve_id, known_ransomware_campaign_use, date_added, source_url, retrieved_at) "
                "VALUES (:cve_id, :known_ransomware_campaign_use, :date_added, :source_url, :retrieved_at) ON CONFLICT DO NOTHING"
            ), k)

        for e in EPSS_SCORES:
            await conn.execute(text(
                "INSERT INTO epss_scores (cve_id, score, percentile, retrieved_at) "
                "VALUES (:cve_id, :score, :percentile, :retrieved_at) ON CONFLICT DO NOTHING"
            ), e)

        for s in SCORES:
            await conn.execute(text(
                "INSERT INTO scores (id, tenant_id, entity_type, entity_id, score, level, effective_level) "
                "VALUES (:id, :tenant_id, :entity_type, :entity_id, :score, :level, :effective_level) "
                "ON CONFLICT DO NOTHING"
            ), s)

        for f in FINDINGS:
            await conn.execute(text(
                "INSERT INTO findings (id, tenant_id, asset_id, finding_type, sources, level, created_at) "
                "VALUES (:id, :tenant_id, :asset_id, :finding_type, CAST(:sources AS jsonb), :level, :created_at) "
                "ON CONFLICT DO NOTHING"
            ), f)

        for case in CASES:
            await conn.execute(text(
                "INSERT INTO cases (id, tenant_id, title, status, level, description, deadline_at, created_at, closed_at) "
                "VALUES (:id, :tenant_id, :title, :status, :level, :description, :deadline_at, :created_at, :closed_at) "
                "ON CONFLICT DO NOTHING"
            ), case)

        # ioc_sightings skipped: public_iocs IDs may differ across DB instances

    # Seed a fake completed exposure result into Redis for each tenant
    _seed_exposure_redis()
    await engine.dispose()
    print("Seed complete.")


def _seed_exposure_redis():
    import json, time
    try:
        import redis as redis_lib  # noqa: PLC0415
        r = redis_lib.Redis(host=os.environ.get("REDIS_HOST", "redis"), port=6379, decode_responses=True)

        EXPOSURE_RESULTS = {
            "00000000-0000-0000-0000-000000000001": {
                "tenant_id": "00000000-0000-0000-0000-000000000001",
                "tenant_score": 85, "tenant_level": "critical", "tenant_effective_level": "critical",
                "domain_scores": {"network": 88, "application": 82, "identity": 70},
                "total_assets": 2,
                "assets": [
                    {"id": "aaaaaaaa-0000-0000-0000-000000000001", "name": "prod-web-01",
                     "reachability": "internet", "criticality": 4, "score": 85, "level": "critical",
                     "findings": [{"id": "ffffffff-0000-0000-0000-000000000001", "level": "high",
                                   "sources": [{"type": "ip", "id": "1.2.3.4"}],
                                   "why": {"factors": {"severity": 0.4, "reachability": 0.3}, "inputs": {}, "floor_applied": None, "rule_version": 1, "sources": []}}]},
                    {"id": "aaaaaaaa-0000-0000-0000-000000000002", "name": "prod-db-01",
                     "reachability": "internal", "criticality": 5, "score": 72, "level": "high",
                     "findings": [{"id": "ffffffff-0000-0000-0000-000000000002", "level": "critical",
                                   "sources": [{"type": "domain", "id": "malware.example.com"}],
                                   "why": {"factors": {"severity": 0.5, "is_kev": 0.2}, "inputs": {}, "floor_applied": None, "rule_version": 1, "sources": []}}]},
                ],
            },
            "11111111-0000-0000-0000-000000000002": {
                "tenant_id": "11111111-0000-0000-0000-000000000002",
                "tenant_score": 91, "tenant_level": "critical", "tenant_effective_level": "critical",
                "domain_scores": {"network": 95, "application": 88, "identity": 75},
                "total_assets": 2,
                "assets": [
                    {"id": "aaaaaaaa-0000-0000-0000-000000000003", "name": "finance-app",
                     "reachability": "internet", "criticality": 5, "score": 91, "level": "critical",
                     "findings": [{"id": "ffffffff-0000-0000-0000-000000000003", "level": "medium",
                                   "sources": [{"type": "ip", "id": "5.6.7.8"}],
                                   "why": {"factors": {"severity": 0.3}, "inputs": {}, "floor_applied": None, "rule_version": 1, "sources": []}}]},
                    {"id": "aaaaaaaa-0000-0000-0000-000000000004", "name": "auth-proxy",
                     "reachability": "internet", "criticality": 4, "score": 60, "level": "high",
                     "findings": []},
                ],
            },
            "11111111-0000-0000-0000-000000000003": {
                "tenant_id": "11111111-0000-0000-0000-000000000003",
                "tenant_score": 78, "tenant_level": "critical", "tenant_effective_level": "critical",
                "domain_scores": {"network": 80, "application": 75, "identity": 65},
                "total_assets": 1,
                "assets": [
                    {"id": "aaaaaaaa-0000-0000-0000-000000000005", "name": "ehr-server",
                     "reachability": "internal", "criticality": 5, "score": 78, "level": "critical",
                     "findings": [{"id": "ffffffff-0000-0000-0000-000000000005", "level": "critical",
                                   "sources": [{"type": "ip", "id": "1.2.3.4"}],
                                   "why": {"factors": {"severity": 0.5, "is_kev": 0.3}, "inputs": {}, "floor_applied": None, "rule_version": 1, "sources": []}}]},
                ],
            },
        }

        now_ts = time.time()
        for tenant_id, result in EXPOSURE_RESULTS.items():
            job = {
                "job_id": f"demo-job-{tenant_id[:8]}",
                "tenant_id": tenant_id,
                "status": "completed",
                "started_at": now_ts - 60,
                "completed_at": now_ts,
                "result": result,
            }
            r.set(f"exposure:last:{tenant_id}", json.dumps(job), ex=86400 * 30)
        print("  exposure results seeded in Redis")
    except Exception as e:
        print(f"  Redis seed skipped: {e}")


asyncio.run(seed())
