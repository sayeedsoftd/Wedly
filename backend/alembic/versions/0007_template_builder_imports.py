"""Phase 11 Admin Template Builder source import & page dimensions metadata

Revision ID: 0007_template_builder_imports
Revises: 0006_phase8_admin_cms
Create Date: 2026-12-14
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0007_template_builder_imports"
down_revision: Union[str, None] = "0006_phase8_admin_cms"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    tpl_cols = {c["name"] for c in inspector.get_columns("templates")}
    if "source_type" not in tpl_cols:
        op.add_column(
            "templates",
            sa.Column("source_type", sa.String(length=30), nullable=False, server_default="scratch"),
        )
    if "source_file_url" not in tpl_cols:
        op.add_column(
            "templates",
            sa.Column("source_file_url", sa.String(length=500), nullable=True),
        )
    if "preview_images_json" not in tpl_cols:
        op.add_column(
            "templates",
            sa.Column("preview_images_json", sa.JSON(), nullable=True),
        )
        op.execute(sa.text("UPDATE templates SET preview_images_json = '[]' WHERE preview_images_json IS NULL"))

    tp_cols = {c["name"] for c in inspector.get_columns("template_pages")}
    if "style_json" not in tp_cols:
        op.add_column(
            "template_pages",
            sa.Column("style_json", sa.JSON(), nullable=True),
        )
        op.execute(sa.text("UPDATE template_pages SET style_json = '{}' WHERE style_json IS NULL"))


def downgrade() -> None:
    op.drop_column("template_pages", "style_json")
    op.drop_column("templates", "preview_images_json")
    op.drop_column("templates", "source_file_url")
    op.drop_column("templates", "source_type")
