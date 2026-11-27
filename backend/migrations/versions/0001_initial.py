"""initial schema — all tables, roles, RLS

Revision ID: 0001
Revises:
Create Date: 2026-11-26

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TENANT_TABLES = [
    "assets", "asset_software", "findings", "leak_matches",
    "scores", "score_history", "alerts", "cases", "reports",
    "graph_nodes", "graph_edges", "integrations", "integration_secrets",
]

_RLS_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def _enable_rls(table: str) -> None:
    op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
    op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY tenant_isolation ON {table} "
        f"AS PERMISSIVE FOR ALL TO app_rw "
        f"USING (tenant_id = {_RLS_EXPR}) "
        f"WITH CHECK (tenant_id = {_RLS_EXPR})"
    )


def upgrade() -> None:
    # -- roles (idempotent) ---------------------------------------------------
    op.execute("""
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_rw') THEN
            CREATE ROLE app_rw NOINHERIT;
          END IF;
          IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'collector_rw') THEN
            CREATE ROLE collector_rw NOINHERIT;
          END IF;
        END $$
    """)

    # -- global tables (no RLS) -----------------------------------------------
    op.create_table(
        "vulnerabilities",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("cve_id", sa.String(20), nullable=False, unique=True),
        sa.Column("description", sa.Text),
        sa.Column("cvss_base_score", sa.Float),
        sa.Column("published_at", sa.DateTime(timezone=True)),
        sa.Column("modified_at", sa.DateTime(timezone=True)),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_vulnerabilities_cve_id", "vulnerabilities", ["cve_id"])

    op.create_table(
        "kev_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("cve_id", sa.String(20), sa.ForeignKey("vulnerabilities.cve_id"), nullable=False, unique=True),
        sa.Column("date_added", sa.Date),
        sa.Column("vendor_project", sa.String(255)),
        sa.Column("product", sa.String(255)),
        sa.Column("vulnerability_name", sa.Text),
        sa.Column("known_ransomware_campaign_use", sa.String(10)),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "epss_scores",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("cve_id", sa.String(20), sa.ForeignKey("vulnerabilities.cve_id"), nullable=False, unique=True),
        sa.Column("score", sa.Float),
        sa.Column("percentile", sa.Float),
        sa.Column("model_version", sa.String(50)),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "attack_techniques",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("technique_id", sa.String(20), nullable=False, unique=True),
        sa.Column("name", sa.String(255)),
        sa.Column("description", sa.Text),
        sa.Column("tactics", postgresql.JSONB),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "public_iocs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("ioc_type", sa.String(20), nullable=False),
        sa.Column("normalized_value", sa.Text, nullable=False),
        sa.Column("first_seen", sa.DateTime(timezone=True)),
        sa.Column("last_seen", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("ioc_type", "normalized_value", name="uq_public_iocs_type_value"),
    )

    op.create_table(
        "ioc_sightings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("ioc_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("public_iocs.id"), nullable=False),
        sa.Column("source", sa.String(100)),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("confidence", sa.Float),
    )

    op.create_table(
        "phishing_urls",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("url", sa.Text),
        sa.Column("normalized_url", sa.Text),
        sa.Column("source", sa.String(100)),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "ransomware_posts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("group_name", sa.String(255)),
        sa.Column("victim_name", sa.String(255)),
        sa.Column("victim_sector", sa.String(255)),
        sa.Column("published_at", sa.DateTime(timezone=True)),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "lookalike_domains",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("original_domain", sa.String(255)),
        sa.Column("lookalike_domain", sa.String(255)),
        sa.Column("permutation_type", sa.String(50)),
        sa.Column("dns_verified", sa.Boolean),
        sa.Column("source_url", sa.Text, nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
    )

    # -- system tables --------------------------------------------------------
    op.create_table(
        "processed_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("event_id", sa.String(255), nullable=False, unique=True),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )

    op.create_table(
        "score_rules",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("params", postgresql.JSONB, nullable=False),
        sa.Column("active", sa.Boolean, nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.UniqueConstraint("name", "version", name="uq_score_rules_name_version"),
    )

    # audit_log has no RLS: Super Admin reads all rows; non-super roles filter at app level
    op.create_table(
        "audit_log",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True)),
        sa.Column("actor_id", sa.String(255)),
        sa.Column("action", sa.String(100)),
        sa.Column("entity_type", sa.String(50)),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("metadata", postgresql.JSONB),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_audit_log_tenant_id", "audit_log", ["tenant_id"])

    # -- per-tenant tables (RLS applied below) --------------------------------
    op.create_table(
        "assets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("hostname", sa.String(255)),
        sa.Column("ip_address", sa.String(45)),
        sa.Column("reachability", sa.String(10), nullable=False, server_default=sa.text("'internal'")),
        sa.Column("criticality", sa.SmallInteger, nullable=False, server_default="3"),
        sa.Column("origin", sa.String(10), nullable=False, server_default=sa.text("'manual'")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.CheckConstraint("reachability IN ('internet','dmz','internal')", name="ck_assets_reachability"),
        sa.CheckConstraint("criticality BETWEEN 1 AND 5", name="ck_assets_criticality"),
    )
    op.create_index("ix_assets_tenant_id", "assets", ["tenant_id"])

    op.create_table(
        "asset_software",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("asset_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("assets.id"), nullable=False),
        sa.Column("cpe", sa.Text),
        sa.Column("version", sa.String(100)),
        sa.Column("software_name", sa.String(255)),
    )
    op.create_index("ix_asset_software_tenant_id", "asset_software", ["tenant_id"])

    op.create_table(
        "findings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("asset_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("assets.id"), nullable=False),
        sa.Column("finding_type", sa.String(50)),
        sa.Column("source_entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("source_entity_type", sa.String(50)),
        sa.Column("sources", postgresql.JSONB, nullable=False, server_default=sa.text("'[]'")),
        sa.Column("s_ctx", sa.Float),
        sa.Column("level", sa.String(10)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_findings_tenant_id", "findings", ["tenant_id"])

    op.create_table(
        "leak_matches",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("asset_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("assets.id")),
        sa.Column("leak_data", postgresql.JSONB),
        sa.Column("origin", sa.String(10), nullable=False, server_default=sa.text("'demo'")),
        sa.Column("sources", postgresql.JSONB, nullable=False, server_default=sa.text("'[]'")),
    )
    op.create_index("ix_leak_matches_tenant_id", "leak_matches", ["tenant_id"])

    op.create_table(
        "scores",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(20)),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("score", sa.Float),
        sa.Column("level", sa.String(10)),
        sa.Column("effective_level", sa.String(10)),
        sa.Column("floor_rule", sa.String(100)),
        sa.Column("why", postgresql.JSONB),
        sa.Column("computed_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_scores_tenant_id", "scores", ["tenant_id"])

    op.create_table(
        "score_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(20)),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("score", sa.Float),
        sa.Column("level", sa.String(10)),
        sa.Column("computed_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_score_history_tenant_id", "score_history", ["tenant_id"])

    op.create_table(
        "alerts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("entity_type", sa.String(20)),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("level_from", sa.String(10)),
        sa.Column("level_to", sa.String(10)),
        sa.Column("why", postgresql.JSONB),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_alerts_tenant_id", "alerts", ["tenant_id"])

    op.create_table(
        "cases",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(255)),
        sa.Column("status", sa.String(20), nullable=False, server_default=sa.text("'open'")),
        sa.Column("assigned_to", sa.String(255)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_cases_tenant_id", "cases", ["tenant_id"])

    op.create_table(
        "reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(255)),
        sa.Column("content", postgresql.JSONB),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_reports_tenant_id", "reports", ["tenant_id"])

    op.create_table(
        "graph_nodes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("node_type", sa.String(20)),
        sa.Column("entity_id", postgresql.UUID(as_uuid=True)),
        sa.Column("properties", postgresql.JSONB),
    )
    op.create_index("ix_graph_nodes_tenant_id", "graph_nodes", ["tenant_id"])

    op.create_table(
        "graph_edges",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("graph_nodes.id"), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("graph_nodes.id"), nullable=False),
        sa.Column("edge_type", sa.String(30)),
        sa.Column("source_ref", sa.Text),
    )
    op.create_index("ix_graph_edges_tenant_id", "graph_edges", ["tenant_id"])

    op.create_table(
        "integrations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("collector_name", sa.String(50)),
        sa.Column("enabled", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("config", postgresql.JSONB, nullable=False, server_default=sa.text("'{}'")),
    )
    op.create_index("ix_integrations_tenant_id", "integrations", ["tenant_id"])

    op.create_table(
        "integration_secrets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("integration_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("integrations.id"), nullable=False),
        sa.Column("key_name", sa.String(100)),
        sa.Column("encrypted_value", sa.LargeBinary),
        sa.Column("key_last4", sa.String(4)),
    )
    op.create_index("ix_integration_secrets_tenant_id", "integration_secrets", ["tenant_id"])

    # -- enable RLS on all per-tenant tables ----------------------------------
    for t in _TENANT_TABLES:
        _enable_rls(t)

    # -- grants on global / system tables to app_rw and collector_rw ----------
    for t in [
        "vulnerabilities", "kev_entries", "epss_scores", "attack_techniques",
        "public_iocs", "ioc_sightings", "phishing_urls",
        "ransomware_posts", "lookalike_domains",
    ]:
        op.execute(f"GRANT SELECT ON {t} TO app_rw")
        op.execute(f"GRANT SELECT, INSERT, UPDATE ON {t} TO collector_rw")

    op.execute("GRANT SELECT, INSERT ON processed_events TO app_rw, collector_rw")
    op.execute("GRANT SELECT ON score_rules TO app_rw")
    op.execute("GRANT INSERT ON audit_log TO app_rw, collector_rw")
    op.execute("GRANT SELECT ON audit_log TO app_rw")

    # -- grants on per-tenant tables to app_rw --------------------------------
    for t in _TENANT_TABLES:
        op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {t} TO app_rw")


def downgrade() -> None:
    for t in reversed(_TENANT_TABLES):
        op.drop_table(t)

    for t in [
        "ioc_sightings", "public_iocs", "kev_entries", "epss_scores",
        "vulnerabilities", "attack_techniques", "phishing_urls",
        "ransomware_posts", "lookalike_domains",
        "processed_events", "score_rules", "audit_log",
    ]:
        op.drop_table(t)

    op.execute("DROP ROLE IF EXISTS app_rw")
    op.execute("DROP ROLE IF EXISTS collector_rw")
