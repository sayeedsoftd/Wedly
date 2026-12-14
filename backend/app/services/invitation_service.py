import re
import secrets
from copy import deepcopy
from datetime import date
from typing import Any, Dict, Optional

from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.responses import AppException
from app.models.models import (
    Invitation,
    InvitationEvent,
    InvitationPage,
    Template,
    User,
)


RESERVED_SLUGS = {
    "api",
    "admin",
    "dashboard",
    "editor",
    "login",
    "register",
    "forgot-password",
    "reset-password",
    "templates",
    "invite",
    "public",
    "health",
    "sitemap",
    "robots",
    "assets",
    "static",
}


def slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9\s-]", "", text.strip().lower())
    cleaned = re.sub(r"[\s_-]+", "-", cleaned).strip("-")
    return cleaned or "wedding-invitation"


def generate_unique_slug(db: Session, base_text: str, exclude_id: Optional[int] = None) -> str:
    base = slugify(base_text)[:180]
    if base in RESERVED_SLUGS or len(base) < 3:
        base = f"{base}-wedding"[:180]
    candidate = base
    while True:
        query = db.query(Invitation).filter(Invitation.slug == candidate)
        if exclude_id is not None:
            query = query.filter(Invitation.id != exclude_id)
        if not query.first():
            return candidate
        candidate = f"{base}-{secrets.token_hex(2)}"


def check_slug_availability(
    db: Session,
    raw_slug: str,
    exclude_id: Optional[int] = None,
) -> Dict[str, Any]:
    raw_clean = (raw_slug or "").strip()
    if len(re.sub(r"[^a-zA-Z0-9\s-]", "", raw_clean)) < 3:
        return {
            "available": False,
            "normalized_slug": slugify(raw_clean) if raw_clean else "",
            "reason": "URL slug must contain at least 3 letters or numbers.",
            "suggestion": generate_unique_slug(db, raw_clean or "wedding-invitation", exclude_id=exclude_id),
        }

    normalized = slugify(raw_clean)[:180]
    if len(normalized) < 3:
        return {
            "available": False,
            "normalized_slug": normalized,
            "reason": "URL slug must be at least 3 characters long.",
            "suggestion": generate_unique_slug(db, f"{normalized}-wedding", exclude_id=exclude_id),
        }

    if normalized in RESERVED_SLUGS:
        return {
            "available": False,
            "normalized_slug": normalized,
            "reason": "This URL slug is reserved by WEDLY.",
            "suggestion": generate_unique_slug(db, f"{normalized}-wedding", exclude_id=exclude_id),
        }

    query = db.query(Invitation).filter(Invitation.slug == normalized)
    if exclude_id is not None:
        query = query.filter(Invitation.id != exclude_id)
    exists = query.first() is not None
    if exists:
        return {
            "available": False,
            "normalized_slug": normalized,
            "reason": "This custom invitation URL is already taken.",
            "suggestion": generate_unique_slug(db, normalized, exclude_id=exclude_id),
        }

    return {
        "available": True,
        "normalized_slug": normalized,
        "reason": None,
        "suggestion": normalized,
    }


def assert_unique_custom_slug(
    db: Session,
    raw_slug: str,
    exclude_id: Optional[int] = None,
) -> str:
    result = check_slug_availability(db, raw_slug, exclude_id=exclude_id)
    if not result["available"]:
        is_conflict = "already taken" in (result["reason"] or "")
        raise AppException(
            status_code=status.HTTP_409_CONFLICT if is_conflict else status.HTTP_400_BAD_REQUEST,
            message=result["reason"] or "Invalid invitation slug.",
            code="DUPLICATE_SLUG" if is_conflict else "INVALID_SLUG",
            details={"suggestion": result["suggestion"]},
        )
    return result["normalized_slug"]


def get_invitation_or_404(db: Session, invitation_id: int, owner: Optional[User] = None) -> Invitation:
    inv = (
        db.query(Invitation)
        .options(
            joinedload(Invitation.template),
            joinedload(Invitation.pages),
            joinedload(Invitation.events),
            joinedload(Invitation.photos),
        )
        .filter(Invitation.id == invitation_id)
        .first()
    )
    if not inv:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Invitation not found.",
            code="INVITATION_NOT_FOUND",
        )
    if owner is not None and inv.user_id != owner.id and owner.role != "admin":
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="You do not have permission to access or modify this invitation.",
            code="FORBIDDEN",
        )
    return inv


def create_invitation_from_template(
    db: Session,
    owner: User,
    template: Optional[Template],
    title: Optional[str] = None,
    custom_slug: Optional[str] = None,
    groom_name: Optional[str] = None,
    bride_name: Optional[str] = None,
    wedding_date: Optional[date] = None,
) -> Invitation:
    sample: Dict[str, Any] = deepcopy(template.preview_config_json) if template else {}
    style: Dict[str, Any] = deepcopy(template.style_metadata_json) if template else {
        "primaryColor": "#6D1A36",
        "secondaryColor": "#D4AF37",
        "backgroundColor": "#FAF5EE",
        "surfaceColor": "#FFFFFF",
        "textColor": "#2D1820",
        "mutedColor": "#7A5C66",
        "headingFont": "Playfair Display",
        "bodyFont": "Cormorant Garamond",
        "accentFont": "Great Vibes",
        "motif": "arch-crest",
        "borderStyle": "double-ornate",
        "layoutVariant": "classic-centered",
        "showIllustrations": True,
    }

    final_groom = (groom_name or sample.get("groom_name") or "Groom Name").strip()
    final_bride = (bride_name or sample.get("bride_name") or "Bride Name").strip()
    final_title = (title or f"{final_groom} & {final_bride}").strip()
    if custom_slug and custom_slug.strip():
        unique_slug = assert_unique_custom_slug(db, custom_slug)
    else:
        unique_slug = generate_unique_slug(db, final_title)

    parsed_date = wedding_date
    if not parsed_date and sample.get("wedding_date"):
        try:
            parsed_date = date.fromisoformat(sample["wedding_date"])
        except ValueError:
            parsed_date = None

    invitation = Invitation(
        user_id=owner.id,
        template_id=template.id if template else None,
        title=final_title,
        slug=unique_slug,
        status="draft",
        groom_name=final_groom,
        bride_name=final_bride,
        groom_parents=sample.get("groom_parents", "Groom's Parents"),
        bride_parents=sample.get("bride_parents", "Bride's Parents"),
        couple_intro=sample.get("couple_intro", "Two hearts beginning a lifelong journey together."),
        wedding_title=sample.get("wedding_title", "The Wedding Celebration"),
        custom_message=sample.get(
            "custom_message",
            "Together with our families, we joyfully invite you to share in our wedding celebration.",
        ),
        wedding_date=parsed_date,
        theme_config_json=style,
        design_json={
            "fontSizeScale": 1,
            "pageSpacing": "comfortable",
            "textAlign": "center",
            "showIllustrations": style.get("showIllustrations", True),
            "backgroundImage": "",
            "imagePosition": "center",
            "coverBadge": "Save The Date",
            "openingCurtainText": "You Are Cordially Invited",
        },
        thumbnail_url=template.thumbnail_url if template else None,
    )
    db.add(invitation)
    db.flush()

    if template and template.pages:
        for tp in sorted(template.pages, key=lambda p: p.page_order):
            layout = deepcopy(tp.layout_json)
            if isinstance(layout.get("elements"), list):
                cloned_els = []
                for el in layout["elements"]:
                    el_copy = deepcopy(el)
                    prefix = str(el_copy.get("type") or "el")[:3]
                    el_copy["id"] = f"{prefix}_{secrets.token_hex(4)}"
                    cloned_els.append(el_copy)
                layout["elements"] = cloned_els
            if tp.page_type == "cover":
                layout["groom_name"] = final_groom
                layout["bride_name"] = final_bride
                if parsed_date:
                    layout["date_label"] = parsed_date.isoformat()
            tp_style = deepcopy(tp.style_json) if isinstance(tp.style_json, dict) and tp.style_json else {}
            embedded_style = layout.get("style_json") if isinstance(layout.get("style_json"), dict) else {}
            merged_style = {
                "width": tp_style.get("width") or embedded_style.get("width") or 420,
                "height": tp_style.get("height") or embedded_style.get("height") or 620,
                "orientation": tp_style.get("orientation") or embedded_style.get("orientation") or "portrait",
                "alignment": layout.get("alignment", "center"),
                "spacing": layout.get("spacing", "comfortable"),
                "show_illustration": layout.get("show_illustration", True),
            }
            db.add(
                InvitationPage(
                    invitation_id=invitation.id,
                    page_order=tp.page_order,
                    page_type=tp.page_type,
                    title=tp.title,
                    content_json=layout,
                    style_json=merged_style,
                    background_json=deepcopy(tp.background_json),
                    is_visible=True,
                )
            )
    else:
        default_pages = [
            (1, "cover", "Wedding Cover", {"subtitle": "Together With Their Families", "title": invitation.wedding_title}),
            (2, "message", "Invitation Message", {"heading": "Cordially Invited", "announcement": invitation.custom_message}),
            (3, "events", "Event Schedule", {"heading": "Wedding Celebrations", "subheading": "Dates, Timings & Venues"}),
            (4, "story", "Couple Story", {"heading": "Our Story", "intro": invitation.couple_intro, "story_body": "Every chapter led us to this day."}),
            (5, "gallery_rsvp", "Gallery and RSVP", {"heading": "Memories & RSVP", "rsvp_prompt": "Kindly confirm your attendance."}),
        ]
        for order, ptype, ptitle, pcontent in default_pages:
            db.add(
                InvitationPage(
                    invitation_id=invitation.id,
                    page_order=order,
                    page_type=ptype,
                    title=ptitle,
                    content_json=pcontent,
                    style_json={"alignment": "center", "spacing": "comfortable", "show_illustration": True},
                    background_json={"color": style.get("backgroundColor", "#FAF5EE"), "pattern": style.get("motif", "arch-crest"), "opacity": 0.12},
                    is_visible=True,
                )
            )

    sample_events = sample.get("events", [])
    if sample_events:
        for idx, ev in enumerate(sample_events):
            db.add(
                InvitationEvent(
                    invitation_id=invitation.id,
                    event_type=ev.get("event_type", "Wedding Ceremony"),
                    title=ev.get("title", "Wedding Ceremony"),
                    event_date=ev.get("event_date"),
                    start_time=ev.get("start_time"),
                    end_time=ev.get("end_time"),
                    venue_name=ev.get("venue_name", ""),
                    venue_address=ev.get("venue_address", ""),
                    maps_url=ev.get("maps_url", ""),
                    description=ev.get("description", ""),
                    image_url=ev.get("image_url", ""),
                    sort_order=idx + 1,
                )
            )
    else:
        db.add(
            InvitationEvent(
                invitation_id=invitation.id,
                event_type="Wedding Ceremony",
                title="Wedding Ceremony",
                event_date=parsed_date.isoformat() if parsed_date else "",
                start_time="17:00",
                end_time="20:00",
                venue_name="Grand Heritage Hall",
                venue_address="100 Celebration Avenue",
                description="Ceremony followed by dinner reception.",
                sort_order=1,
            )
        )

    if template:
        template.usage_count = (template.usage_count or 0) + 1

    db.commit()
    return get_invitation_or_404(db, invitation.id, owner)
