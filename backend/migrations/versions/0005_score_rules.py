"""Add score_rules table (global) + webhook_url on tenants + criticality on assets.

Revision ID: 0005
Revises: 0004
Create Date: 2026-11-27

"""
import json
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_DEFAULT_PARAMS = {
    "s_base_weights": {"severity": 0.5, "confidence": 0.3, "recency": 0.2},
    "e_exposure_floor": 0.2,
    "i_impact": {"base": 0.4, "range": 0.6, "scale": 4},
    "r_asset_cap": 0.15,
    "r_asset_other_coeff": 0.05,
    "betas": {"infrastructure": 0.40, "leak": 0.30, "phishing": 0.20, "reputation": 0.10},
    "floors": {"kev_confirmed": 0.40, "kev_ransomware_internet": 0.70},
    "thresholds": {"medium": 0.2, "high": 0.4, "critical": 0.7},
    "hysteresis": 0.05,
}


def upgrade() -> None:
    op.create_table(
        "score_rules",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("version", sa.Integer, nullable=False, index=True),
        sa.Column("params", postgresql.JSONB, nullable=False),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()")),
        sa.Column("created_by", sa.String(255)),
        sa.Column("change_reason", sa.Text),
    )
    op.create_index("ix_score_rules_active", "score_rules", ["is_active"],
                    postgresql_where=sa.text("is_active = true"))

    # Seed default rule version 1
    score_rules_tbl = sa.table(
        "score_rules",
        sa.column("version", sa.Integer()),
        sa.column("params", postgresql.JSONB()),
        sa.column("is_active", sa.Boolean()),
        sa.column("created_by", sa.String()),
        sa.column("change_reason", sa.Text()),
    )
    op.execute(
        score_rules_tbl.insert().values(
            version=1,
            params=_DEFAULT_PARAMS,
            is_active=True,
            created_by="system",
            change_reason="initial seed",
        )
    )

    op.execute("GRANT SELECT, INSERT, UPDATE ON score_rules TO app_rw")

    # Additional columns used by the scoring engine
    op.add_column("tenants", sa.Column("webhook_url", sa.String(500)))
    op.add_column("assets", sa.Column("criticality", sa.Integer, server_default="3"))


def downgrade() -> None:
    op.drop_column("assets", "criticality")
    op.drop_column("tenants", "webhook_url")
    op.drop_table("score_rules")
