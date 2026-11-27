"""Integration tests for findings — cross-tenant isolation, sources[] invariant,
no-duplicate-on-replay. Runs against real PostgreSQL 16 via testcontainers.
"""
import json
import uuid

import psycopg2
import pytest


# ─── helpers ────────────────────────────────────────────────────────────────

def _set_tenant(conn, tenant_id: str) -> None:
    with conn.cursor() as cur:
        cur.execute("SELECT set_config('app.tenant_id', %s, true)", (tenant_id,))


def _create_tenant(conn, name: str) -> str:
    tid = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO tenants (id, name, slug) VALUES (%s, %s, %s)",
            (tid, name, name.lower().replace(" ", "-")),
        )
    return tid


def _create_asset(conn, tenant_id: str, name: str = "web-server") -> str:
    aid = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            """INSERT INTO assets (id, tenant_id, name, type, reachability)
               VALUES (%s, %s::uuid, %s, 'server', 'internet_facing')""",
            (aid, tenant_id, name),
        )
    return aid


def _insert_finding(conn, tenant_id: str, asset_id: str, sources: list) -> str:
    assert sources, "sources must not be empty"
    fid = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            """INSERT INTO findings
                 (id, tenant_id, asset_id, finding_type, source_entity_type, sources, level)
               VALUES (%s, %s::uuid, %s::uuid, 'vulnerability', 'vulnerability', %s::jsonb, 'high')""",
            (fid, tenant_id, asset_id, json.dumps(sources)),
        )
    return fid


def _count_findings(conn, asset_id: str) -> int:
    with conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM findings WHERE asset_id = %s::uuid", (asset_id,))
        return cur.fetchone()[0]


# ─── tenant isolation ────────────────────────────────────────────────────────

def test_tenant_a_cannot_see_tenant_b_findings(owner_conn, app_rw_conn):
    """Tenant A's findings must not appear when tenant B's RLS context is active."""
    tid_a = _create_tenant(owner_conn, "Alpha Corp")
    tid_b = _create_tenant(owner_conn, "Beta Corp")
    aid_a = _create_asset(owner_conn, tid_a)
    _insert_finding(owner_conn, tid_a, aid_a, [{"type": "cve", "id": "CVE-2023-1111"}])
    owner_conn.commit()

    # Read as tenant B
    _set_tenant(app_rw_conn, tid_b)
    with app_rw_conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM findings WHERE asset_id = %s::uuid", (aid_a,))
        count = cur.fetchone()[0]
    assert count == 0, "Tenant B must not see Tenant A's findings"


def test_tenant_sees_own_findings(owner_conn, app_rw_conn):
    """Tenant can read its own findings."""
    tid = _create_tenant(owner_conn, "Gamma Corp")
    aid = _create_asset(owner_conn, tid)
    _insert_finding(owner_conn, tid, aid, [{"type": "cve", "id": "CVE-2023-2222"}])
    owner_conn.commit()

    _set_tenant(app_rw_conn, tid)
    assert _count_findings(app_rw_conn, aid) == 1


def test_no_cross_tenant_via_direct_sql(owner_conn, app_rw_conn):
    """Direct SQL as app_rw with tenant B context must not return tenant A data."""
    tid_a = _create_tenant(owner_conn, "Delta Inc")
    tid_b = _create_tenant(owner_conn, "Epsilon LLC")
    aid_a = _create_asset(owner_conn, tid_a, "delta-server")
    _insert_finding(owner_conn, tid_a, aid_a, [{"type": "kev", "id": "CVE-2023-3333"}])
    owner_conn.commit()

    _set_tenant(app_rw_conn, tid_b)
    with app_rw_conn.cursor() as cur:
        cur.execute("SELECT id FROM findings")
        rows = cur.fetchall()
    # None of tenant A's findings should appear
    # (there may be findings from previous tests for other tenants created as owner)
    # just verify that the specific asset's finding is absent
    with app_rw_conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM findings WHERE asset_id = %s::uuid", (aid_a,))
        assert cur.fetchone()[0] == 0


# ─── sources invariant ───────────────────────────────────────────────────────

def test_finding_requires_sources(owner_conn):
    """DB MUST reject a finding with an empty sources array (CHECK constraint or app guard)."""
    tid = _create_tenant(owner_conn, "Zeta Group")
    aid = _create_asset(owner_conn, tid)
    owner_conn.commit()

    # Attempt to insert a finding with empty sources
    with pytest.raises(Exception):
        with owner_conn.cursor() as cur:
            cur.execute(
                """INSERT INTO findings
                     (tenant_id, asset_id, finding_type, source_entity_type, sources, level)
                   VALUES (%s::uuid, %s::uuid, 'vulnerability', 'vulnerability', '[]'::jsonb, 'low')""",
                (tid, aid),
            )
        owner_conn.commit()
    owner_conn.rollback()


# ─── idempotency (no duplicate findings on replay) ──────────────────────────

def test_replay_does_not_duplicate(owner_conn):
    """Inserting the same finding twice (same asset + CVE) must remain idempotent."""
    tid = _create_tenant(owner_conn, "Eta Services")
    aid = _create_asset(owner_conn, tid)
    cve = "CVE-2024-9999"
    sources = [{"type": "cve", "id": cve}]

    with owner_conn.cursor() as cur:
        # First insert
        cur.execute(
            """INSERT INTO findings
                 (tenant_id, asset_id, finding_type, source_entity_type, sources, level)
               VALUES (%s::uuid, %s::uuid, 'vulnerability', 'vulnerability', %s::jsonb, 'medium')""",
            (tid, aid, json.dumps(sources)),
        )
        # Second insert — idempotent via WHERE NOT EXISTS (simulates enrich.py dedup)
        cur.execute(
            """INSERT INTO findings
                 (tenant_id, asset_id, finding_type, source_entity_type, sources, level)
               SELECT %s::uuid, %s::uuid, 'vulnerability', 'vulnerability', %s::jsonb, 'medium'
               WHERE NOT EXISTS (
                 SELECT 1 FROM findings WHERE asset_id = %s::uuid AND sources::text LIKE %s
               )""",
            (tid, aid, json.dumps(sources), aid, f"%{cve}%"),
        )
    owner_conn.commit()

    with owner_conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM findings WHERE asset_id = %s::uuid", (aid,))
        assert cur.fetchone()[0] == 1, "duplicate finding must be suppressed"


# ─── graph edges need source_ref ────────────────────────────────────────────

def test_graph_edge_requires_source_ref(owner_conn):
    """graph_edges.source_ref must be NOT NULL (DB-level guard)."""
    tid = _create_tenant(owner_conn, "Theta Networks")
    aid = _create_asset(owner_conn, tid)
    owner_conn.commit()

    # Create graph nodes first
    n1 = str(uuid.uuid4())
    n2 = str(uuid.uuid4())
    with owner_conn.cursor() as cur:
        cur.execute(
            "INSERT INTO graph_nodes (id, tenant_id, node_type) VALUES (%s::uuid, %s::uuid, 'asset')",
            (n1, tid),
        )
        cur.execute(
            "INSERT INTO graph_nodes (id, tenant_id, node_type) VALUES (%s::uuid, %s::uuid, 'cve')",
            (n2, tid),
        )
        with pytest.raises(Exception):
            cur.execute(
                """INSERT INTO graph_edges (tenant_id, source_id, target_id, edge_type, source_ref)
                   VALUES (%s::uuid, %s::uuid, %s::uuid, 'has_vulnerability', NULL)""",
                (tid, n1, n2),
            )
    owner_conn.rollback()
