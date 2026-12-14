"""Phase 6 RSVP, Guest Groups, Invitation Guests, and Event Attendance

Revision ID: 0005_phase6_rsvp_guests
Revises: 0004_phase5_public_sharing
Create Date: 2026-12-13

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_phase6_rsvp_guests"
down_revision: Union[str, None] = "0004_phase5_public_sharing"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "guest_groups",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("invitation_id", sa.Integer(), sa.ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("description", sa.String(200), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("invitation_id", "name", name="uq_invitation_guest_group_name"),
    )

    with op.batch_alter_table("invitation_guests") as batch_op:
        batch_op.add_column(sa.Column("group_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("invitation_status", sa.String(30), nullable=False, server_default="not_invited"))
        batch_op.add_column(sa.Column("rsvp_status", sa.String(30), nullable=False, server_default="pending"))
        batch_op.add_column(sa.Column("dietary_preferences", sa.String(255), nullable=True))
        batch_op.add_column(sa.Column("notes", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))

    with op.batch_alter_table("rsvp_responses") as batch_op:
        batch_op.add_column(sa.Column("dietary_preferences", sa.String(255), nullable=True))
        batch_op.add_column(sa.Column("submission_token", sa.String(80), nullable=True))
        batch_op.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "event_attendance",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("rsvp_response_id", sa.Integer(), sa.ForeignKey("rsvp_responses.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("invitation_id", sa.Integer(), sa.ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("event_id", sa.Integer(), sa.ForeignKey("invitation_events.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("attendance_status", sa.String(30), nullable=False, server_default="accepts", index=True),
        sa.Column("num_attendees", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("rsvp_response_id", "event_id", name="uq_rsvp_event_attendance"),
    )


def downgrade() -> None:
    op.drop_table("event_attendance")
    with op.batch_alter_table("rsvp_responses") as batch_op:
        batch_op.drop_column("updated_at")
        batch_op.drop_column("submission_token")
        batch_op.drop_column("dietary_preferences")
    with op.batch_alter_table("invitation_guests") as batch_op:
        batch_op.drop_column("updated_at")
        batch_op.drop_column("notes")
        batch_op.drop_column("dietary_preferences")
        batch_op.drop_column("rsvp_status")
        batch_op.drop_column("invitation_status")
        batch_op.drop_column("group_id")
    op.drop_table("guest_groups")
