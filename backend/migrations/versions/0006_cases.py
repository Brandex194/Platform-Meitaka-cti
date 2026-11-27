"""0006 — Cases workspace + SLA config on tenants.

Creates: cases, case_findings (link table), case_notes
Adds:    tenants.sla_config JSONB (hours per level, configurable)
"""
import json

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

_SLA_DEFAULT = {"critical": 4, "high": 24, "medium": 120, "low": 360}


def upgrade():
    op.add_column(
        "tenants",
        sa.Column(
            "sla_config",
            JSONB,
            nullable=False,
            server_default=sa.text(f"'{json.dumps(_SLA_DEFAULT)}'::jsonb"),
        ),
    )

    op.create_table(
        "cases",
        sa.Column("id", UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="open"),
        sa.Column("level", sa.String(10), nullable=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("assignee_id", UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("now()")),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deadline_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status IN ('open','in_progress','resolved','closed')",
            name="ck_case_status",
        ),
    )

    op.create_table(
        "case_findings",
        sa.Column("case_id", UUID(as_uuid=True),
                  sa.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False),
        sa.Column("finding_id", UUID(as_uuid=True), nullable=False),
        sa.Column("added_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("now()")),
        sa.PrimaryKeyConstraint("case_id", "finding_id"),
    )

    op.create_table(
        "case_notes",
        sa.Column("id", UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("case_id", UUID(as_uuid=True),
                  sa.ForeignKey("cases.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author_id", sa.String(255), nullable=False),
        sa.Column("body", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("now()")),
    )

    # RLS: cases tenant-scoped
    op.execute("ALTER TABLE cases ENABLE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY cases_tenant ON cases "
        "USING (tenant_id = current_setting('app.tenant_id')::uuid)"
    )

    op.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON cases TO app_rw")
    op.execute("GRANT SELECT, INSERT, DELETE ON case_findings TO app_rw")
    op.execute("GRANT SELECT, INSERT ON case_notes TO app_rw")


def downgrade():
    op.execute("DROP POLICY IF EXISTS cases_tenant ON cases")
    op.drop_table("case_notes")
    op.drop_table("case_findings")
    op.drop_table("cases")
    op.drop_column("tenants", "sla_config")
