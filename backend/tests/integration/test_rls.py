"""RLS integration tests — 4 required cases + cross-tenant leak test.

Requires a real PostgreSQL 16 instance (provided by conftest.py via testcontainers).
Run with: pytest tests/integration/test_rls.py
"""
import uuid

import psycopg2
import pytest


def _new_id() -> str:
    return str(uuid.uuid4())


def _insert_asset(cur, tenant_id: str, asset_id: str | None = None) -> str:
    aid = asset_id or _new_id()
    cur.execute(
        "INSERT INTO assets (id, tenant_id, name, reachability, criticality) "
        "VALUES (%s::uuid, %s::uuid, 'Test Asset', 'internal', 3)",
        (aid, tenant_id),
    )
    return aid


# ── case 1: wrong tenant returns 0 rows ──────────────────────────────────────

def test_wrong_tenant_returns_zero_rows(owner_conn, app_rw_conn):
    """app_rw set to tenant_b cannot see tenant_a's assets."""
    tenant_a, tenant_b = _new_id(), _new_id()

    with owner_conn.cursor() as cur:
        _insert_asset(cur, tenant_a)

    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        cur.execute("SET LOCAL app.tenant_id = %s", (tenant_b,))
        cur.execute("SELECT COUNT(*) FROM assets")
        assert cur.fetchone()[0] == 0

    app_rw_conn.rollback()


# ── case 2: no tenant set returns 0 rows (fail-closed) ───────────────────────

def test_no_tenant_returns_zero_rows(owner_conn, app_rw_conn):
    """app_rw with no tenant_id configured returns 0 rows from any tenant table."""
    tenant_a = _new_id()

    with owner_conn.cursor() as cur:
        _insert_asset(cur, tenant_a)

    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        # deliberately do NOT set app.tenant_id
        cur.execute("SELECT COUNT(*) FROM assets")
        assert cur.fetchone()[0] == 0

    app_rw_conn.rollback()


# ── case 3: consecutive requests on same connection don't share tenant ────────

def test_consecutive_requests_dont_share_tenant(app_rw_conn):
    """LOCAL setting is cleared at transaction boundary — not carried to next request."""
    tenant_a = _new_id()

    # Transaction 1: set tenant_a
    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        cur.execute("SET LOCAL app.tenant_id = %s", (tenant_a,))
        cur.execute("SELECT current_setting('app.tenant_id', true)")
        assert cur.fetchone()[0] == tenant_a

    app_rw_conn.commit()  # LOCAL settings cleared here

    # Transaction 2: tenant_id must be absent
    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        cur.execute("SELECT current_setting('app.tenant_id', true)")
        result = cur.fetchone()[0]
        assert result in (None, ""), f"tenant leaked between transactions: {result!r}"

    app_rw_conn.rollback()


# ── case 4: INSERT with wrong tenant_id is rejected ──────────────────────────

def test_insert_wrong_tenant_rejected(app_rw_conn):
    """WITH CHECK policy rejects INSERTs where tenant_id != configured app.tenant_id."""
    tenant_a, tenant_b = _new_id(), _new_id()

    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        cur.execute("SET LOCAL app.tenant_id = %s", (tenant_a,))

        with pytest.raises(psycopg2.Error):
            cur.execute(
                "INSERT INTO assets (id, tenant_id, name, reachability, criticality) "
                "VALUES (%s::uuid, %s::uuid, 'Injected', 'internal', 1)",
                (_new_id(), tenant_b),
            )

    app_rw_conn.rollback()


# ── case 5 (e2e): leak_matches do not leak between tenants ───────────────────

def test_no_leak_between_tenants(owner_conn, app_rw_conn):
    """leak_matches for tenant_a are invisible to tenant_b (end-to-end RLS check)."""
    tenant_a, tenant_b = _new_id(), _new_id()

    with owner_conn.cursor() as cur:
        # Insert a synthetic (demo) leak for tenant_a
        cur.execute(
            "INSERT INTO leak_matches (id, tenant_id, origin, sources) "
            "VALUES (%s::uuid, %s::uuid, 'demo', '[]'::jsonb)",
            (_new_id(), tenant_a),
        )

    # Tenant B should see 0 leak_matches
    with app_rw_conn.cursor() as cur:
        cur.execute("SET LOCAL ROLE app_rw")
        cur.execute("SET LOCAL app.tenant_id = %s", (tenant_b,))
        cur.execute("SELECT COUNT(*) FROM leak_matches")
        assert cur.fetchone()[0] == 0

    app_rw_conn.rollback()
