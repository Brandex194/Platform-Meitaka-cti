# Meitaka CTI

> B2B multi-tenant Cyber Threat Intelligence platform — portfolio project.

## Architecture

```
 Browser
    │
    ▼
┌──────────────┐   HTTPS   ┌───────────────────┐
│  Nginx/SPA   │ ────────► │  FastAPI backend  │
│  (React)     │           │  (Uvicorn)        │
└──────────────┘           └────────┬──────────┘
                                    │
              ┌─────────────────────┼─────────────────────┐
              ▼                     ▼                     ▼
     ┌──────────────┐    ┌──────────────────┐   ┌──────────────┐
     │ PostgreSQL 16│    │  Redis 7         │   │  Keycloak 24 │
     │ (RLS per     │    │  (rate-limit,    │   │  (OIDC/JWT)  │
     │  tenant)     │    │   job state,     │   └──────────────┘
     └──────────────┘    │   VT cache)      │
                         └──────────────────┘
              ▲
     ┌────────┴────────┐
     │  Celery workers │
     │  beat + worker  │
     │  + consumer     │
     └─────────────────┘
              ▲
     ┌────────┴────────┐
     │ External feeds  │
     │ NVD · KEV · VT  │
     │ URLhaus · MISP  │
     └─────────────────┘
```

**Data flow for a threat feed:** Celery beat → collector task → Redis queue → pipeline consumer → PostgreSQL (`iocs`, `findings`) → scoring worker → `scores` table → dashboard/exposure API.

**Multi-tenancy:** every table with tenant data has RLS enabled. The backend sets `app.tenant_id` as a transaction-local parameter; `app_rw` has no `BYPASSRLS` and is never table owner.

## Stack

| Layer | Technology |
|-------|-----------|
| API | FastAPI + asyncpg (async SQLAlchemy 2.0) |
| Workers | Celery + Redis Streams |
| DB | PostgreSQL 16 with Row-Level Security (RLS) |
| Auth | Keycloak 24 (OIDC) |
| Frontend | React 18 + Vite + TypeScript |
| Migrations | Alembic (async, owner role) |
| Config | pydantic-settings (env vars only) |

## Quick start (Docker)

```bash
cp .env.example .env
# Edit .env — set all change_me values and generate ENCRYPTION_MASTER_KEY:
# python -c "import secrets,base64; print(base64.b64encode(secrets.token_bytes(32)).decode())"

make demo
```

This builds images, waits for health checks, and loads idempotent seed data with 5 demo tenants.

| URL | Service |
|-----|---------|
| http://localhost:5173 | Frontend |
| http://localhost:8000/api/docs | API docs (`DEBUG=true` only) |
| http://localhost:8080 | Keycloak |
| http://localhost:8025 | Mailpit (dev email) |

## 5-minute demo walkthrough

All users share the password set in `DEMO_*_PASSWORD` variables.

| Step | Role | Action |
|------|------|--------|
| 1 | `super@meitaka.demo` (super_admin) | Log in → Tenants page → see all 5 demo tenants |
| 2 | `admin@acme.demo` (tenant_admin) | Switch to ACME → Dashboard → risk score, KEV badge |
| 3 | `analyst@acme.demo` (analyst) | Exposure page → click "Avvia analisi" → watch job complete |
| 4 | `analyst@acme.demo` (analyst) | Cases → create case → add finding → open graph tab |
| 5 | `viewer@acme.demo` (viewer) | Dashboard → read-only, no analyze button, no create forms |

## Development

```bash
# Backend tests (real PostgreSQL via testcontainers)
cd backend && pytest -m "not live" --tb=short

# Frontend
cd frontend && npm test -- --run && npm run typecheck

# Lint everything
make lint
```

## What is tested and what is not

### Tested (CI-green)
- RLS isolation: separate DB sessions per tenant, real PostgreSQL 16 (testcontainers)
- SLA state machine: all transitions including boundary at exactly 1 hour
- VT rate-limiter: sliding window with injectable clock; cache-hit skips HTTP
- Scoring rules: `compute_asset_score` with mocked DB; each factor isolated
- Exposure job state machine: queued → running → completed/failed in Redis
- Attack graph: no edge without `source_ref` enforced at build time
- Dashboard API: shape, auth (401/403), empty-data case
- Frontend components: RiskClients, Dashboard (MSW), WhyScore, ExposureIntelligence, AttackGraph

### Not tested (known gaps)
- Full end-to-end browser flows (Playwright/Selenium not set up)
- MISP integration: `@pytest.mark.live` tests require a running MISP instance
- WeasyPrint PDF rendering: no PDF output validated in CI (binary output)
- Keycloak realm configuration correctness beyond health-check
- Terraform `apply` — only `validate` runs in CI; no cloud credentials in CI

## Known limits

- **Scoring model is a heuristic.** The formula `score = base × exposure × impact` is configured in `scoring_rules` and tunable per tenant, but it is not a certified risk framework. It correlates with CVSS/EPSS but does not replace them. Treat scores as relative indicators, not absolute measures.
- **WeasyPrint requires system libs.** The backend Dockerfile must install `libpango`, `libgobject-2.0`, `libcairo` etc. before `RUN pip install weasyprint`. Missing libs cause `ImportError` at startup.
- **MISP Docker image is community-maintained.** `ghcr.io/misp/misp-docker/misp-core` changes layout frequently; the `MISP_ADMIN_PASSPHRASE` env var in `docker-compose.yml` is a placeholder — check the image docs for the current bootstrap method.
- **Checkov findings on Terraform.** Some Checkov rules (e.g. `CKV_AWS_*` for ElastiCache encryption-at-rest) may fire on the basic configuration; each should be reviewed and either fixed or documented with a `#checkov:skip` comment before production use.
- **Super-admin break-glass.** The impersonation flow requires a `motivation` field and writes to `audit_log`. It never bypasses RLS directly — it sets `app.tenant_id` like any other request.

## Source attributions

| Feed | License / Terms |
|------|----------------|
| NVD CVE | Public domain (NIST) |
| CISA KEV | Public domain (US Government) |
| EPSS | CC BY 4.0 (FIRST.org) |
| URLhaus | CC0 (abuse.ch) |
| ThreatFox | CC0 (abuse.ch) |
| Phishunt | Free for non-commercial use |
| Ransomware.live | Research feed — check terms before production use |
| Have I Been Pwned | Commercial API key required |
| VirusTotal | Commercial API key required |
| MISP | AGPL-3.0 (self-hosted) |

## Helm deployment

```bash
helm dependency update helm/meitaka-cti
helm install meitaka-cti helm/meitaka-cti \
  --set encryption.masterKeySecretName=my-secret \
  --set database.url="postgresql+asyncpg://app_rw:..." \
  --set redis.url="redis://..."
```

External PostgreSQL, Redis and Keycloak are configured via `values.yaml`. Set `postgresql.enabled=false` etc. to skip bundled dev charts.

## Infrastructure (validate only)

```bash
cd infra/terraform/azure && terraform init -backend=false && terraform validate
cd infra/terraform/aws   && terraform init -backend=false && terraform validate
```

No `apply` — credentials and remote state are not configured here. Supply `TF_VAR_postgres_admin_password` / `TF_VAR_db_password` before any real apply.

## CI jobs

`.github/workflows/ci.yml` runs: ruff · bandit · pip-audit · pytest (coverage ≥ 80% global / 95% critical modules) · npm test · typecheck · build · npm audit · gitleaks · trivy (CRITICAL CVEs only) · helm lint + template · terraform validate + checkov (Azure + AWS).
