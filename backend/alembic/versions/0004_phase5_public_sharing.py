"""Phase 5 public invitation visitor analytics table

Revision ID: 0004_phase5_public_sharing
Revises: 0003_free_platform
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_phase5_public_sharing"
down_revision: Union[str, None] = "0003_free_platform"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "invitation_visits",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invitation_id", sa.Integer(), sa.ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("visitor_token", sa.String(80), nullable=False, index=True),
        sa.Column("referrer", sa.String(500), nullable=True),
        sa.Column("device_category", sa.String(30), nullable=False, server_default="desktop", index=True),
        sa.Column("ip_hash", sa.String(64), nullable=True, index=True),
        sa.Column("visited_at", sa.DateTime(timezone=True), nullable=False, index=True),
    )


def downgrade() -> None:
    op.drop_table("invitation_visits")
