from datetime import date, datetime
import re
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


_HTML_TAG_RE = re.compile(r"<[^>]+>")
_PHONE_ALLOWED_RE = re.compile(r"^[+\d\s().-]{6,25}$")


def strip_html(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = _HTML_TAG_RE.sub("", value).strip()
    return cleaned


def validate_optional_phone(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    digits = re.sub(r"\D", "", cleaned)
    if not _PHONE_ALLOWED_RE.match(cleaned) or len(digits) < 6:
        raise ValueError("Please enter a valid phone number.")
    return cleaned


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth & Users ----------
class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(..., min_length=10)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserProfileSchema(ORMModel):
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    partner_name: Optional[str] = None
    wedding_date: Optional[date] = None
    location: Optional[str] = None
    bio: Optional[str] = None
    preferences_json: Dict[str, Any] = Field(default_factory=dict)


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    avatar_url: Optional[str] = Field(None, max_length=500)
    phone: Optional[str] = Field(None, max_length=50)
    partner_name: Optional[str] = Field(None, max_length=150)
    wedding_date: Optional[date] = None
    location: Optional[str] = Field(None, max_length=200)
    bio: Optional[str] = Field(None, max_length=2000)
    preferences_json: Optional[Dict[str, Any]] = None

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return validate_optional_phone(v)

    @field_validator("full_name", "partner_name", "location", "bio")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class UserSummary(ORMModel):
    id: int
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    is_verified: bool
    google_connected: bool = False
    created_at: datetime
    profile: Optional[UserProfileSchema] = None


class FavoriteCreateRequest(BaseModel):
    template_id: int


# ---------- Templates ----------
class TemplateCategorySchema(ORMModel):
    id: int
    name: str
    slug: str
    description: Optional[str] = None
    icon: Optional[str] = None
    sort_order: int
    is_active: bool


class TemplateCategoryWrite(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    slug: Optional[str] = Field(None, max_length=140)
    description: Optional[str] = None
    icon: Optional[str] = Field(None, max_length=80)
    sort_order: int = 0
    is_active: bool = True


class TemplatePageSchema(ORMModel):
    id: int
    page_order: int
    page_type: str
    title: str
    layout_json: Dict[str, Any]
    style_json: Dict[str, Any] = Field(default_factory=dict)
    background_json: Dict[str, Any]


class TemplatePageWrite(BaseModel):
    page_order: int = 1
    page_type: str = Field("cover", max_length=60)
    title: str = Field(..., min_length=1, max_length=160)
    layout_json: Dict[str, Any] = Field(default_factory=dict)
    style_json: Dict[str, Any] = Field(default_factory=dict)
    background_json: Dict[str, Any] = Field(default_factory=dict)


class TemplateListItem(ORMModel):
    id: int
    category_id: int
    name: str
    slug: str
    description: str
    thumbnail_url: Optional[str] = None
    source_type: str = "scratch"
    source_file_url: Optional[str] = None
    preview_images_json: List[str] = Field(default_factory=list)
    preview_config_json: Dict[str, Any]
    style_metadata_json: Dict[str, Any]
    is_published: bool
    is_featured: bool
    is_archived: bool = False
    version: int = 1
    usage_count: int
    created_at: datetime
    category: Optional[TemplateCategorySchema] = None


class TemplateDetail(TemplateListItem):
    pages: List[TemplatePageSchema] = Field(default_factory=list)


class TemplateWrite(BaseModel):
    category_id: int
    name: str = Field(..., min_length=2, max_length=180)
    slug: Optional[str] = Field(None, max_length=200)
    description: str = Field(..., min_length=5)
    thumbnail_url: Optional[str] = Field(None, max_length=500)
    source_type: str = Field("scratch", max_length=30)
    source_file_url: Optional[str] = Field(None, max_length=500)
    preview_images_json: List[str] = Field(default_factory=list)
    preview_config_json: Dict[str, Any] = Field(default_factory=dict)
    style_metadata_json: Dict[str, Any] = Field(default_factory=dict)
    is_published: bool = True
    is_featured: bool = False
    is_archived: bool = False
    pages: Optional[List[TemplatePageWrite]] = None


# ---------- Invitations ----------
class InvitationPageSchema(ORMModel):
    id: int
    invitation_id: int
    page_order: int
    page_type: str
    title: str
    content_json: Dict[str, Any]
    style_json: Dict[str, Any]
    background_json: Dict[str, Any]
    is_visible: bool


class InvitationPageCreate(BaseModel):
    page_type: str = Field("custom", max_length=60)
    title: str = Field(..., min_length=1, max_length=160)
    content_json: Dict[str, Any] = Field(default_factory=dict)
    style_json: Dict[str, Any] = Field(default_factory=dict)
    background_json: Dict[str, Any] = Field(default_factory=dict)
    is_visible: bool = True


class InvitationPageUpdate(BaseModel):
    page_order: Optional[int] = None
    page_type: Optional[str] = Field(None, max_length=60)
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    content_json: Optional[Dict[str, Any]] = None
    style_json: Optional[Dict[str, Any]] = None
    background_json: Optional[Dict[str, Any]] = None
    is_visible: Optional[bool] = None


class ReorderIdsRequest(BaseModel):
    ordered_ids: List[int] = Field(..., min_length=1)


class InvitationEventSchema(ORMModel):
    id: int
    invitation_id: int
    event_type: str
    title: str
    event_date: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    venue_name: str
    venue_address: str
    maps_url: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    sort_order: int


class InvitationEventWrite(BaseModel):
    event_type: str = Field("Wedding Ceremony", max_length=80)
    title: str = Field(..., min_length=1, max_length=180)
    event_date: Optional[str] = Field(None, max_length=40)
    start_time: Optional[str] = Field(None, max_length=30)
    end_time: Optional[str] = Field(None, max_length=30)
    venue_name: str = Field("", max_length=200)
    venue_address: str = Field("", max_length=350)
    maps_url: Optional[str] = Field(None, max_length=500)
    description: Optional[str] = None
    image_url: Optional[str] = Field(None, max_length=500)
    sort_order: int = 0


class InvitationPhotoSchema(ORMModel):
    id: int
    invitation_id: int
    category: str
    image_url: str
    cloudinary_public_id: Optional[str] = None
    caption: Optional[str] = None
    sort_order: int
    width: Optional[int] = None
    height: Optional[int] = None
    created_at: datetime


class InvitationPhotoCreate(BaseModel):
    category: Literal["couple", "family", "engagement", "gallery"] = "gallery"
    image_url: str = Field(..., min_length=5, max_length=500)
    cloudinary_public_id: Optional[str] = Field(None, max_length=255)
    caption: Optional[str] = Field(None, max_length=255)
    sort_order: Optional[int] = Field(None, ge=1, le=4)
    width: Optional[int] = None
    height: Optional[int] = None


class InvitationPhotoUpdate(BaseModel):
    category: Optional[Literal["couple", "family", "engagement", "gallery"]] = None
    image_url: Optional[str] = Field(None, min_length=5, max_length=500)
    cloudinary_public_id: Optional[str] = Field(None, max_length=255)
    caption: Optional[str] = Field(None, max_length=255)
    sort_order: Optional[int] = Field(None, ge=1, le=4)
    width: Optional[int] = None
    height: Optional[int] = None


class InvitationCreate(BaseModel):
    template_id: Optional[int] = None
    title: Optional[str] = Field(None, max_length=200)
    slug: Optional[str] = Field(None, max_length=220)
    groom_name: Optional[str] = Field(None, max_length=150)
    bride_name: Optional[str] = Field(None, max_length=150)
    wedding_date: Optional[date] = None


class InvitationUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    slug: Optional[str] = Field(None, min_length=3, max_length=220)
    groom_name: Optional[str] = Field(None, max_length=150)
    bride_name: Optional[str] = Field(None, max_length=150)
    groom_parents: Optional[str] = Field(None, max_length=255)
    bride_parents: Optional[str] = Field(None, max_length=255)
    couple_intro: Optional[str] = None
    wedding_title: Optional[str] = Field(None, max_length=200)
    custom_message: Optional[str] = None
    wedding_date: Optional[date] = None
    theme_config_json: Optional[Dict[str, Any]] = None
    design_json: Optional[Dict[str, Any]] = None
    thumbnail_url: Optional[str] = Field(None, max_length=500)


class InvitationListItem(ORMModel):
    id: int
    user_id: int
    template_id: Optional[int] = None
    title: str
    slug: str
    status: str
    groom_name: str
    bride_name: str
    wedding_title: str
    wedding_date: Optional[date] = None
    theme_config_json: Dict[str, Any]
    thumbnail_url: Optional[str] = None
    views_count: int
    published_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    template: Optional[TemplateListItem] = None


class InvitationDetail(InvitationListItem):
    groom_parents: str
    bride_parents: str
    couple_intro: str
    custom_message: str
    design_json: Dict[str, Any]
    pages: List[InvitationPageSchema] = Field(default_factory=list)
    events: List[InvitationEventSchema] = Field(default_factory=list)
    photos: List[InvitationPhotoSchema] = Field(default_factory=list)


# ---------- RSVP & Guest Wishes ----------
class EventAttendanceInput(BaseModel):
    event_id: int
    attendance_status: Literal["accepts", "declines", "maybe"] = "accepts"
    num_attendees: int = Field(1, ge=1, le=20)


class EventAttendanceSchema(ORMModel):
    id: int
    event_id: int
    attendance_status: str
    num_attendees: int


class RsvpCreate(BaseModel):
    guest_name: str = Field(..., min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=50)
    attendance_status: Literal["accepts", "declines", "maybe"]
    num_attendees: int = Field(1, ge=1, le=20)
    dietary_preferences: Optional[str] = Field(None, max_length=255)
    message: Optional[str] = Field(None, max_length=1500)
    submission_token: Optional[str] = Field(None, max_length=80)
    event_responses: List[EventAttendanceInput] = Field(default_factory=list)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return validate_optional_phone(v)

    @field_validator("guest_name", "dietary_preferences", "message")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class RsvpUpdate(BaseModel):
    attendance_status: Optional[Literal["accepts", "declines", "maybe"]] = None
    num_attendees: Optional[int] = Field(None, ge=1, le=20)
    dietary_preferences: Optional[str] = Field(None, max_length=255)
    message: Optional[str] = Field(None, max_length=1500)

    @field_validator("dietary_preferences", "message")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class RsvpSchema(ORMModel):
    id: int
    invitation_id: int
    guest_id: Optional[int] = None
    guest_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    attendance_status: str
    num_attendees: int
    dietary_preferences: Optional[str] = None
    message: Optional[str] = None
    created_at: datetime
    event_attendances: List[EventAttendanceSchema] = Field(default_factory=list)


class GuestMessageCreate(BaseModel):
    guest_name: str = Field(..., min_length=2, max_length=150)
    message: str = Field(..., min_length=3, max_length=1500)

    @field_validator("guest_name", "message")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class GuestMessageSchema(ORMModel):
    id: int
    invitation_id: int
    guest_name: str
    message: str
    status: str
    is_flagged: bool
    created_at: datetime


class GuestMessageModeration(BaseModel):
    status: Literal["approved", "pending", "rejected", "hidden"]
    is_flagged: Optional[bool] = None


# ---------- Guest Management ----------
class GuestGroupCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: Optional[str] = Field(None, max_length=200)

    @field_validator("name", "description")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class GuestGroupSchema(ORMModel):
    id: int
    invitation_id: int
    name: str
    description: Optional[str] = None
    created_at: datetime


class InvitationGuestWrite(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=50)
    group_id: Optional[int] = None
    group_name: Optional[str] = Field("Other", max_length=80)
    max_guests: int = Field(1, ge=1, le=20)
    invitation_status: Literal["not_invited", "invited"] = "not_invited"
    rsvp_status: Literal["pending", "accepts", "declines", "maybe"] = "pending"
    dietary_preferences: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = Field(None, max_length=1000)

    @field_validator("phone")
    @classmethod
    def _check_phone(cls, v: Optional[str]) -> Optional[str]:
        return validate_optional_phone(v)

    @field_validator("name", "group_name", "dietary_preferences", "notes")
    @classmethod
    def _clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_html(v)


class InvitationGuestSchema(ORMModel):
    id: int
    invitation_id: int
    group_id: Optional[int] = None
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    group_name: Optional[str] = None
    max_guests: int
    invitation_status: str
    rsvp_status: str
    dietary_preferences: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime


class GuestCsvImportRequest(BaseModel):
    csv_text: str = Field(..., min_length=2)


# ---------- Website Settings ----------
class WebsiteSettingUpdate(BaseModel):
    setting_value_json: Dict[str, Any]
    description: Optional[str] = None


# ---------- Phase 3: Design Editor & Assets ----------
class DesignPageWrite(BaseModel):
    id: Optional[int] = None
    page_order: int = 1
    page_type: str = Field("custom", max_length=60)
    title: str = Field(..., min_length=1, max_length=160)
    content_json: Dict[str, Any] = Field(default_factory=dict)
    style_json: Dict[str, Any] = Field(default_factory=dict)
    background_json: Dict[str, Any] = Field(default_factory=dict)
    is_visible: bool = True


class InvitationDesignUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    slug: Optional[str] = Field(None, min_length=3, max_length=220)
    groom_name: Optional[str] = Field(None, max_length=150)
    bride_name: Optional[str] = Field(None, max_length=150)
    groom_parents: Optional[str] = Field(None, max_length=255)
    bride_parents: Optional[str] = Field(None, max_length=255)
    couple_intro: Optional[str] = None
    wedding_title: Optional[str] = Field(None, max_length=200)
    custom_message: Optional[str] = None
    wedding_date: Optional[date] = None
    theme_config_json: Optional[Dict[str, Any]] = None
    design_json: Optional[Dict[str, Any]] = None
    pages: Optional[List[DesignPageWrite]] = None


class DesignAssetSchema(ORMModel):
    id: int
    user_id: Optional[int] = None
    asset_type: str
    category: str
    name: str
    url: Optional[str] = None
    cloudinary_public_id: Optional[str] = None
    svg_key: Optional[str] = None
    tags_json: List[str] = Field(default_factory=list)
    is_system: bool
    is_active: bool
    width: Optional[int] = None
    height: Optional[int] = None
    created_at: datetime


class DesignAssetCreate(BaseModel):
    asset_type: Literal["image", "illustration", "decoration", "background", "pattern"] = "decoration"
    category: str = Field("General Elements", max_length=80)
    name: str = Field(..., min_length=2, max_length=180)
    url: Optional[str] = Field(None, max_length=500)
    svg_key: Optional[str] = Field(None, max_length=120)
    tags_json: List[str] = Field(default_factory=list)


# ---------- Phase 5: Public Visit & Sharing ----------
class VisitCreate(BaseModel):
    visitor_id: Optional[str] = Field(None, max_length=80)
    referrer: Optional[str] = Field(None, max_length=500)
    device_category: Optional[Literal["mobile", "tablet", "desktop", "bot"]] = None


# ---------- Phase 8: Admin CMS, Audit & Assets ----------
class AdminUserStatusUpdate(BaseModel):
    is_active: bool


class AdminAssetUpdate(BaseModel):
    asset_type: Optional[Literal["image", "illustration", "decoration", "background", "pattern"]] = None
    category: Optional[str] = Field(None, max_length=80)
    name: Optional[str] = Field(None, min_length=2, max_length=180)
    url: Optional[str] = Field(None, max_length=500)
    svg_key: Optional[str] = Field(None, max_length=120)
    tags_json: Optional[List[str]] = None
    is_active: Optional[bool] = None


class TestimonialWrite(BaseModel):
    couple_name: str = Field(..., min_length=2, max_length=150)
    location: str = Field("", max_length=150)
    quote: str = Field(..., min_length=5, max_length=2000)
    rating: int = Field(5, ge=1, le=5)
    is_published: bool = True
    sort_order: int = 0

    @field_validator("couple_name", "location", "quote")
    @classmethod
    def _clean(cls, v: str) -> str:
        return strip_html(v) or ""


class TestimonialSchema(ORMModel):
    id: int
    couple_name: str
    location: str
    quote: str
    rating: int
    is_published: bool
    sort_order: int
    created_at: datetime


class FaqItemWrite(BaseModel):
    question: str = Field(..., min_length=3, max_length=300)
    answer: str = Field(..., min_length=3, max_length=4000)
    is_published: bool = True
    sort_order: int = 0

    @field_validator("question", "answer")
    @classmethod
    def _clean(cls, v: str) -> str:
        return strip_html(v) or ""


class FaqItemSchema(ORMModel):
    id: int
    question: str
    answer: str
    is_published: bool
    sort_order: int
    created_at: datetime


class WebsiteContentWrite(BaseModel):
    title: str = Field("", max_length=220)
    subtitle: str = Field("", max_length=320)
    body: str = Field("", max_length=20000)
    content_json: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("title", "subtitle", "body")
    @classmethod
    def _clean(cls, v: str) -> str:
        return strip_html(v) or ""


class WebsiteContentSchema(ORMModel):
    id: int
    section_key: str
    title: str
    subtitle: str
    body: str
    content_json: Dict[str, Any] = Field(default_factory=dict)
    updated_at: datetime


class AdminActivityLogSchema(ORMModel):
    id: int
    admin_id: Optional[int] = None
    action: str
    target_type: str
    target_id: Optional[int] = None
    target_label: str
    metadata_json: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime



