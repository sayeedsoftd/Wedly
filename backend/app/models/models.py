from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    role: Mapped[str] = mapped_column(String(30), default="user", nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    google_id: Mapped[Optional[str]] = mapped_column(String(255), unique=True, nullable=True, index=True)
    reset_token_hash: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    reset_token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile: Mapped[Optional["UserProfile"]] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    invitations: Mapped[List["Invitation"]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    favorites: Mapped[List["Favorite"]] = relationship(back_populates="user", cascade="all, delete-orphan")

    @property
    def google_connected(self) -> bool:
        return bool(self.google_id)


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    avatar_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    partner_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    wedding_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferences_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="profile")


class TemplateCategory(Base):
    __tablename__ = "template_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(140), unique=True, nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    icon: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    templates: Mapped[List["Template"]] = relationship(back_populates="category")


class Template(Base):
    __tablename__ = "templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("template_categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    preview_config_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    style_metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    source_type: Mapped[str] = mapped_column(String(30), default="scratch", nullable=False)
    source_file_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    preview_images_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    usage_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_by: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    category: Mapped["TemplateCategory"] = relationship(back_populates="templates")
    pages: Mapped[List["TemplatePage"]] = relationship(
        back_populates="template",
        cascade="all, delete-orphan",
        order_by="TemplatePage.page_order",
    )
    favorites: Mapped[List["Favorite"]] = relationship(back_populates="template", cascade="all, delete-orphan")


class TemplatePage(Base):
    __tablename__ = "template_pages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("templates.id", ondelete="CASCADE"), nullable=False, index=True)
    page_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    page_type: Mapped[str] = mapped_column(String(60), nullable=False, default="cover")
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    layout_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    style_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    background_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    template: Mapped["Template"] = relationship(back_populates="pages")


class Invitation(Base):
    __tablename__ = "invitations"
    __table_args__ = (
        Index("ix_invitations_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    template_id: Mapped[Optional[int]] = mapped_column(ForeignKey("templates.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    slug: Mapped[str] = mapped_column(String(220), unique=True, nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False, index=True)

    groom_name: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    bride_name: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    groom_parents: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    bride_parents: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    couple_intro: Mapped[str] = mapped_column(Text, default="", nullable=False)
    wedding_title: Mapped[str] = mapped_column(String(200), default="The Wedding Celebration", nullable=False)
    custom_message: Mapped[str] = mapped_column(Text, default="", nullable=False)
    wedding_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    theme_config_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    design_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    views_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    owner: Mapped["User"] = relationship(back_populates="invitations")
    template: Mapped[Optional["Template"]] = relationship()
    pages: Mapped[List["InvitationPage"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="InvitationPage.page_order",
    )
    events: Mapped[List["InvitationEvent"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="InvitationEvent.sort_order",
    )
    photos: Mapped[List["InvitationPhoto"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="InvitationPhoto.sort_order",
    )
    guests: Mapped[List["InvitationGuest"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="InvitationGuest.created_at.desc()",
    )
    guest_groups: Mapped[List["GuestGroup"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="GuestGroup.id",
    )
    rsvp_responses: Mapped[List["RsvpResponse"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="RsvpResponse.created_at.desc()",
    )
    guest_messages: Mapped[List["GuestMessage"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="GuestMessage.created_at.desc()",
    )
    visits: Mapped[List["InvitationVisit"]] = relationship(
        back_populates="invitation",
        cascade="all, delete-orphan",
        order_by="InvitationVisit.visited_at.desc()",
    )


class InvitationPage(Base):
    __tablename__ = "invitation_pages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    page_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    page_type: Mapped[str] = mapped_column(String(60), nullable=False, default="cover")
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    content_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    style_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    background_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="pages")


class InvitationEvent(Base):
    __tablename__ = "invitation_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, default="Wedding Ceremony")
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    event_date: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    start_time: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    end_time: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    venue_name: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    venue_address: Mapped[str] = mapped_column(String(350), default="", nullable=False)
    maps_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="events")
    event_attendances: Mapped[List["EventAttendance"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan",
    )


class InvitationPhoto(Base):
    __tablename__ = "invitation_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(50), default="gallery", nullable=False)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    cloudinary_public_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    caption: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="photos")


class GuestGroup(Base):
    __tablename__ = "guest_groups"
    __table_args__ = (UniqueConstraint("invitation_id", "name", name="uq_invitation_guest_group_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="guest_groups")
    guests: Mapped[List["InvitationGuest"]] = relationship(back_populates="group")


class InvitationGuest(Base):
    __tablename__ = "invitation_guests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    group_id: Mapped[Optional[int]] = mapped_column(ForeignKey("guest_groups.id", ondelete="SET NULL"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    group_name: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    max_guests: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    invitation_status: Mapped[str] = mapped_column(String(30), default="not_invited", nullable=False, index=True)
    rsvp_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False, index=True)
    dietary_preferences: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="guests")
    group: Mapped[Optional["GuestGroup"]] = relationship(back_populates="guests")


class RsvpResponse(Base):
    __tablename__ = "rsvp_responses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    guest_id: Mapped[Optional[int]] = mapped_column(ForeignKey("invitation_guests.id", ondelete="SET NULL"), nullable=True)
    guest_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    attendance_status: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    num_attendees: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    dietary_preferences: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    submission_token: Mapped[Optional[str]] = mapped_column(String(80), nullable=True, index=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="rsvp_responses")
    event_attendances: Mapped[List["EventAttendance"]] = relationship(
        back_populates="rsvp_response",
        cascade="all, delete-orphan",
    )


class EventAttendance(Base):
    __tablename__ = "event_attendance"
    __table_args__ = (UniqueConstraint("rsvp_response_id", "event_id", name="uq_rsvp_event_attendance"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    rsvp_response_id: Mapped[int] = mapped_column(ForeignKey("rsvp_responses.id", ondelete="CASCADE"), nullable=False, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("invitation_events.id", ondelete="CASCADE"), nullable=False, index=True)
    attendance_status: Mapped[str] = mapped_column(String(30), default="accepts", nullable=False, index=True)
    num_attendees: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    rsvp_response: Mapped["RsvpResponse"] = relationship(back_populates="event_attendances")
    event: Mapped["InvitationEvent"] = relationship(back_populates="event_attendances")


class GuestMessage(Base):
    __tablename__ = "guest_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    guest_name: Mapped[str] = mapped_column(String(150), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="approved", nullable=False, index=True)
    is_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    invitation: Mapped["Invitation"] = relationship(back_populates="guest_messages")


class Favorite(Base):
    __tablename__ = "favorites"
    __table_args__ = (UniqueConstraint("user_id", "template_id", name="uq_user_template_favorite"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    template_id: Mapped[int] = mapped_column(ForeignKey("templates.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="favorites")
    template: Mapped["Template"] = relationship(back_populates="favorites")


class WebsiteSetting(Base):
    __tablename__ = "website_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    setting_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    setting_value_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class DesignAsset(Base):
    __tablename__ = "design_assets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    asset_type: Mapped[str] = mapped_column(String(40), nullable=False, default="image", index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, default="general", index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    cloudinary_public_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    svg_key: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    tags_json: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    width: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    height: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class InvitationVisit(Base):
    __tablename__ = "invitation_visits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    invitation_id: Mapped[int] = mapped_column(ForeignKey("invitations.id", ondelete="CASCADE"), nullable=False, index=True)
    visitor_token: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    referrer: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    device_category: Mapped[str] = mapped_column(String(30), default="desktop", nullable=False, index=True)
    ip_hash: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    visited_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    invitation: Mapped["Invitation"] = relationship(back_populates="visits")


class AdminActivityLog(Base):
    __tablename__ = "admin_activity_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    admin_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    target_type: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    target_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    target_label: Mapped[str] = mapped_column(String(220), default="", nullable=False)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    admin: Mapped[Optional["User"]] = relationship()


class Testimonial(Base):
    __tablename__ = "testimonials"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    couple_name: Mapped[str] = mapped_column(String(150), nullable=False)
    location: Mapped[str] = mapped_column(String(150), default="", nullable=False)
    quote: Mapped[str] = mapped_column(Text, nullable=False)
    rating: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class FaqItem(Base):
    __tablename__ = "faq_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    question: Mapped[str] = mapped_column(String(300), nullable=False)
    answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class WebsiteContent(Base):
    __tablename__ = "website_content"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    section_key: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(220), default="", nullable=False)
    subtitle: Mapped[str] = mapped_column(String(320), default="", nullable=False)
    body: Mapped[str] = mapped_column(Text, default="", nullable=False)
    content_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


