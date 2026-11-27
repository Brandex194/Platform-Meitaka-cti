"""Add CHECK constraint: findings.sources and leak_matches.sources must not be empty.

Revision ID: 0004
Revises: 0003
Create Date: 2026-11-27

"""
from typing import Sequence, Union

from alembic import op

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_findings_sources_nonempty",
        "findings",
        "jsonb_array_length(sources) > 0",
    )
    op.create_check_constraint(
        "ck_leak_matches_sources_nonempty",
        "leak_matches",
        "jsonb_array_length(sources) > 0",
    )


def downgrade() -> None:
    op.drop_constraint("ck_findings_sources_nonempty", "findings")
    op.drop_constraint("ck_leak_matches_sources_nonempty", "leak_matches")
