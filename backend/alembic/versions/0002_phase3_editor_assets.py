"""Phase 3 editor assets and template versioning

Revision ID: 0002_phase3_editor
Revises: 0001_initial
Create Date: 2026-12-12

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_phase3_editor"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("templates", sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("templates", sa.Column("version", sa.Integer(), nullable=False, server_default="1"))

    op.create_table(
        "design_assets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
        sa.Column("asset_type", sa.String(40), nullable=False, server_default="image"),
        sa.Column("category", sa.String(80), nullable=False, server_default="general"),
        sa.Column("name", sa.String(180), nullable=False),
        sa.Column("url", sa.String(500), nullable=True),
        sa.Column("cloudinary_public_id", sa.String(255), nullable=True),
        sa.Column("svg_key", sa.String(120), nullable=True),
        sa.Column("tags_json", sa.JSON(), nullable=False),
        sa.Column("is_system", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_design_assets_type_cat", "design_assets", ["asset_type", "category"])


def downgrade() -> None:
    op.drop_table("design_assets")
    op.drop_column("templates", "version")
    op.drop_column("templates", "is_archived")
