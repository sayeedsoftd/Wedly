from datetime import date, datetime, timedelta, timezone
import hashlib
import logging
import re
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_optional_user
from app.core.rate_limit import get_client_ip, public_form_limiter, visit_limiter
from app.core.responses import AppException, success_response
from app.db.session import get_db
from app.models.models import (
    EventAttendance,
    FaqItem,
    GuestMessage,
    Invitation,
    InvitationEvent,
    InvitationGuest,
    InvitationVisit,
    RsvpResponse,
    Testimonial,
    User,
    WebsiteContent,
    WebsiteSetting,
)
from app.schemas.schemas import (
    FaqItemSchema,
    GuestMessageCreate,
    GuestMessageSchema,
    InvitationEventSchema,
    InvitationPageSchema,
    InvitationPhotoSchema,
    RsvpCreate,
    RsvpSchema,
    TestimonialSchema,
    VisitCreate,
    WebsiteContentSchema,
)
from app.services.email_service import send_rsvp_owner_notification
from app.services.invitation_service import check_slug_availability
from app.services.seo_service import (
    build_invitation_seo_metadata,
    detect_device_category,
    is_crawler_or_bot,
    render_invitation_og_html,
    render_invitation_og_svg,
    sanitize_referrer,
)

router = APIRouter(prefix="/public", tags=["Public Invitations & Catalog"])
client_err_logger = logging.getLogger("wedly.frontend")

SPAM_PATTERNS = [
    re.compile(r"https?://", re.IGNORECASE),
    re.compile(r"\b(viagra|casino|crypto|loan|lottery|click here)\b", re.IGNORECASE),
]


class ClientErrorReport(BaseModel):
    category: str = Field("runtime", max_length=40)
    message: str = Field(..., min_length=1, max_length=300)
    path: str = Field("/", max_length=160)


@router.post("/client-errors", status_code=status.HTTP_202_ACCEPTED)
def report_client_error(payload: ClientErrorReport, request: Request):
    public_form_limiter.check(f"err:{get_client_ip(request)}")
    safe_msg = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[redacted-email]", payload.message)
    safe_msg = re.sub(r"Bearer\s+[A-Za-z0-9._-]+", "Bearer [redacted]", safe_msg)
    client_err_logger.warning("Frontend error [%s] at %s: %s", payload.category, payload.path, safe_msg)
    return success_response(data={"logged": True})


def _contains_spam(text: str) -> bool:
    return any(pattern.search(text) for pattern in SPAM_PATTERNS)


def _resolve_rsvp_open_status(inv: Invitation) -> dict:
    design = inv.design_json or {}
    rsvp_enabled = design.get("rsvpEnabled", True) is not False
    deadline_raw = (design.get("rsvpDeadline") or "").strip()
    custom_closed = (design.get("rsvpClosedMessage") or "").strip()
    event_rsvp_enabled = bool(design.get("eventRsvpEnabled", False))

    is_open = rsvp_enabled
    closed_reason = custom_closed or "RSVPs for this wedding invitation are currently closed."

    if rsvp_enabled and deadline_raw:
        try:
            deadline_date = date.fromisoformat(deadline_raw[:10])
            if datetime.now(timezone.utc).date() > deadline_date:
                is_open = False
                closed_reason = custom_closed or f"The RSVP deadline ({deadline_date.isoformat()}) has passed."
        except ValueError:
            pass

    return {
        "is_open": is_open,
        "rsvp_enabled": rsvp_enabled,
        "deadline": deadline_raw or None,
        "closed_message": closed_reason if not is_open else None,
        "event_rsvp_enabled": event_rsvp_enabled,
    }


def _get_accessible_invitation_or_404(
    db: Session,
    slug: str,
    preview: bool,
    current_user: Optional[User],
) -> Invitation:
    inv = (
        db.query(Invitation)
        .options(
            joinedload(Invitation.pages),
            joinedload(Invitation.events),
            joinedload(Invitation.photos),
            joinedload(Invitation.guest_messages),
        )
        .filter(Invitation.slug == slug)
        .first()
    )
    if not inv:
        raise AppException(status_code=404, message="Invitation not found.", code="INVITATION_NOT_FOUND")

    is_owner_or_admin = current_user is not None and (current_user.id == inv.user_id or current_user.role == "admin")
    if inv.status != "published" and not (preview and is_owner_or_admin):
        raise AppException(
            status_code=404,
            message="This wedding invitation is not published yet.",
            code="INVITATION_UNPUBLISHED",
        )
    return inv


@router.get("/settings")
def get_public_settings(db: Session = Depends(get_db)):
    rows = db.query(WebsiteSetting).all()
    payload = {r.setting_key: r.setting_value_json for r in rows}

    content_rows = db.query(WebsiteContent).all()
    payload["content"] = {
        c.section_key: WebsiteContentSchema.model_validate(c).model_dump(mode="json")
        for c in content_rows
    }

    testimonials = (
        db.query(Testimonial)
        .filter(Testimonial.is_published == True)  # noqa: E712
        .order_by(Testimonial.sort_order.asc(), Testimonial.id.asc())
        .all()
    )
    payload["testimonials"] = [TestimonialSchema.model_validate(t).model_dump(mode="json") for t in testimonials]

    faqs = (
        db.query(FaqItem)
        .filter(FaqItem.is_published == True)  # noqa: E712
        .order_by(FaqItem.sort_order.asc(), FaqItem.id.asc())
        .all()
    )
    payload["faqs"] = [FaqItemSchema.model_validate(f).model_dump(mode="json") for f in faqs]
    return success_response(data=payload)


@router.get("/invitations/{slug}/availability")
def check_public_slug_availability(
    slug: str,
    exclude_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    result = check_slug_availability(db, slug, exclude_id=exclude_id)
    return success_response(data=result)


@router.get("/invitations/{slug}/metadata")
def get_public_invitation_metadata(
    slug: str,
    request: Request,
    preview: bool = Query(False),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    inv = _get_accessible_invitation_or_404(db, slug, preview=preview, current_user=current_user)
    meta = build_invitation_seo_metadata(inv, request=request, is_preview=preview and inv.status != "published")
    return success_response(data=meta)


@router.get("/invitations/{slug}/cover-image.svg")
def get_public_invitation_cover_svg(
    slug: str,
    db: Session = Depends(get_db),
):
    inv = (
        db.query(Invitation)
        .options(joinedload(Invitation.events))
        .filter(Invitation.slug == slug, Invitation.status == "published")
        .first()
    )
    if not inv:
        raise AppException(status_code=404, message="Published invitation not found.", code="INVITATION_NOT_FOUND")
    svg_content = render_invitation_og_svg(inv)
    return Response(
        content=svg_content,
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=300"},
    )


@router.get("/invitations/{slug}/og-html")
def get_public_invitation_og_html(
    slug: str,
    request: Request,
    preview: bool = Query(False),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    inv = _get_accessible_invitation_or_404(db, slug, preview=preview, current_user=current_user)
    meta = build_invitation_seo_metadata(inv, request=request, is_preview=preview and inv.status != "published")
    return Response(content=render_invitation_og_html(meta), media_type="text/html")


@router.get("/invitations/{slug}")
def get_public_invitation(
    slug: str,
    request: Request,
    preview: bool = Query(False),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    inv = _get_accessible_invitation_or_404(db, slug, preview=preview, current_user=current_user)
    approved_messages = [m for m in inv.guest_messages if m.status == "approved"]
    visible_pages = [p for p in inv.pages if p.is_visible]
    meta = build_invitation_seo_metadata(inv, request=request, is_preview=preview and inv.status != "published")

    return success_response(
        data={
            "id": inv.id,
            "slug": inv.slug,
            "status": inv.status,
            "title": inv.title,
            "groom_name": inv.groom_name,
            "bride_name": inv.bride_name,
            "groom_parents": inv.groom_parents,
            "bride_parents": inv.bride_parents,
            "couple_intro": inv.couple_intro,
            "wedding_title": inv.wedding_title,
            "custom_message": inv.custom_message,
            "wedding_date": inv.wedding_date.isoformat() if inv.wedding_date else None,
            "theme_config_json": inv.theme_config_json,
            "design_json": inv.design_json,
            "pages": [InvitationPageSchema.model_validate(p).model_dump(mode="json") for p in visible_pages],
            "events": [InvitationEventSchema.model_validate(e).model_dump(mode="json") for e in inv.events],
            "photos": [InvitationPhotoSchema.model_validate(ph).model_dump(mode="json") for ph in inv.photos],
            "guest_messages": [GuestMessageSchema.model_validate(m).model_dump(mode="json") for m in approved_messages],
            "rsvp_status_info": _resolve_rsvp_open_status(inv),
            "seo": meta,
        }
    )


@router.post("/invitations/{slug}/visit")
def track_public_invitation_visit(
    slug: str,
    payload: VisitCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    client_ip = get_client_ip(request)
    visit_limiter.check(f"visit:{slug}:{client_ip}")

    inv = db.query(Invitation).filter(Invitation.slug == slug, Invitation.status == "published").first()
    if not inv:
        raise AppException(status_code=404, message="Published invitation not found.", code="INVITATION_NOT_FOUND")

    user_agent = request.headers.get("user-agent", "")
    if payload.device_category == "bot" or is_crawler_or_bot(user_agent):
        return success_response(
            data={"recorded": False, "deduplicated": False, "reason": "bot_ignored", "views_count": inv.views_count}
        )

    ip_hash = hashlib.sha256(f"wedly-visit:{client_ip}".encode("utf-8")).hexdigest()
    raw_token = (payload.visitor_id or "").strip()
    visitor_token = raw_token[:80] if len(raw_token) >= 8 else f"anon-{ip_hash[:24]}"
    device_category = detect_device_category(user_agent, payload.device_category)
    raw_referrer = payload.referrer if payload.referrer is not None else request.headers.get("referer")
    clean_referrer = sanitize_referrer(raw_referrer)

    dedupe_cutoff = datetime.now(timezone.utc) - timedelta(minutes=30)
    recent_dup = (
        db.query(InvitationVisit)
        .filter(
            InvitationVisit.invitation_id == inv.id,
            InvitationVisit.visited_at >= dedupe_cutoff,
            or_(
                InvitationVisit.visitor_token == visitor_token,
                (InvitationVisit.ip_hash == ip_hash) & (InvitationVisit.device_category == device_category),
            ),
        )
        .first()
    )
    if recent_dup:
        return success_response(
            data={"recorded": False, "deduplicated": True, "views_count": inv.views_count}
        )

    visit = InvitationVisit(
        invitation_id=inv.id,
        visitor_token=visitor_token,
        referrer=clean_referrer,
        device_category=device_category,
        ip_hash=ip_hash,
    )
    db.add(visit)
    inv.views_count = (inv.views_count or 0) + 1
    db.commit()

    return success_response(
        data={
            "recorded": True,
            "deduplicated": False,
            "device_category": device_category,
            "referrer": clean_referrer,
            "views_count": inv.views_count,
        }
    )


@router.post("/invitations/{slug}/rsvp", status_code=status.HTTP_201_CREATED)
def submit_public_rsvp(
    slug: str,
    payload: RsvpCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    client_ip = get_client_ip(request)
    public_form_limiter.check(f"rsvp:{slug}:{client_ip}")

    inv = (
        db.query(Invitation)
        .options(joinedload(Invitation.events), joinedload(Invitation.owner))
        .filter(Invitation.slug == slug, Invitation.status == "published")
        .first()
    )
    if not inv:
        raise AppException(status_code=404, message="Published invitation not found.", code="INVITATION_NOT_FOUND")

    rsvp_info = _resolve_rsvp_open_status(inv)
    if not rsvp_info["is_open"]:
        raise AppException(
            status_code=400,
            message=rsvp_info["closed_message"] or "RSVP submissions are closed for this invitation.",
            code="RSVP_CLOSED",
        )

    clean_name = (payload.guest_name or "").strip()
    if len(clean_name) < 2:
        raise AppException(status_code=400, message="Please provide your full name.", code="INVALID_NAME")

    # Duplicate submission protection
    sub_token = (payload.submission_token or "").strip() or None
    if sub_token:
        existing_token = (
            db.query(RsvpResponse)
            .filter(RsvpResponse.invitation_id == inv.id, RsvpResponse.submission_token == sub_token)
            .first()
        )
        if existing_token:
            raise AppException(
                status_code=409,
                message="Your RSVP has already been submitted.",
                code="DUPLICATE_RSVP",
            )

    clean_email = str(payload.email).strip().lower() if payload.email else None
    if clean_email:
        existing_email = (
            db.query(RsvpResponse)
            .filter(RsvpResponse.invitation_id == inv.id, func.lower(RsvpResponse.email) == clean_email)
            .first()
        )
        if existing_email:
            raise AppException(
                status_code=409,
                message="An RSVP with this email address has already been recorded.",
                code="DUPLICATE_RSVP",
            )

    recent_cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)
    recent_same = (
        db.query(RsvpResponse)
        .filter(
            RsvpResponse.invitation_id == inv.id,
            func.lower(RsvpResponse.guest_name) == clean_name.lower(),
            RsvpResponse.ip_address == client_ip,
            RsvpResponse.created_at >= recent_cutoff,
        )
        .first()
    )
    if recent_same:
        raise AppException(
            status_code=409,
            message="A response with this name was just submitted. Thank you!",
            code="DUPLICATE_RSVP",
        )

    # Only match manually managed guest if explicit email or exact phone matches
    matched_guest = None
    if clean_email:
        matched_guest = (
            db.query(InvitationGuest)
            .filter(InvitationGuest.invitation_id == inv.id, func.lower(InvitationGuest.email) == clean_email)
            .first()
        )
    elif payload.phone:
        matched_guest = (
            db.query(InvitationGuest)
            .filter(InvitationGuest.invitation_id == inv.id, InvitationGuest.phone == payload.phone)
            .first()
        )

    attendees = 1 if payload.attendance_status == "declines" else payload.num_attendees
    rsvp = RsvpResponse(
        invitation_id=inv.id,
        guest_id=matched_guest.id if matched_guest else None,
        guest_name=clean_name,
        email=clean_email,
        phone=payload.phone,
        attendance_status=payload.attendance_status,
        num_attendees=attendees,
        dietary_preferences=payload.dietary_preferences or None,
        message=payload.message or None,
        submission_token=sub_token,
        ip_address=client_ip,
    )
    db.add(rsvp)
    db.flush()

    if payload.event_responses:
        valid_event_ids = {ev.id for ev in inv.events}
        seen_ev = set()
        for er in payload.event_responses:
            if er.event_id not in valid_event_ids:
                raise AppException(status_code=400, message="Selected event does not belong to this invitation.", code="INVALID_EVENT")
            if er.event_id in seen_ev:
                continue
            seen_ev.add(er.event_id)
            db.add(
                EventAttendance(
                    rsvp_response_id=rsvp.id,
                    invitation_id=inv.id,
                    event_id=er.event_id,
                    attendance_status=er.attendance_status,
                    num_attendees=1 if er.attendance_status == "declines" else er.num_attendees,
                )
            )

    if matched_guest:
        matched_guest.rsvp_status = payload.attendance_status
        if payload.dietary_preferences:
            matched_guest.dietary_preferences = payload.dietary_preferences

    db.commit()
    db.refresh(rsvp)

    notify_res = {"sent": False, "reason": "smtp_not_configured"}
    if inv.owner and inv.owner.email:
        notify_res = send_rsvp_owner_notification(
            owner_email=inv.owner.email,
            owner_name=inv.owner.full_name,
            invitation_title=inv.title,
            guest_name=rsvp.guest_name,
            attendance_status=rsvp.attendance_status,
            num_attendees=rsvp.num_attendees,
            message=rsvp.message,
        )

    out = RsvpSchema.model_validate(rsvp).model_dump(mode="json")
    out["email_notification_sent"] = notify_res["sent"]
    return success_response(
        data=out,
        message="Thank you! Your RSVP has been recorded.",
    )


def _create_guest_wish_internal(
    slug: str,
    payload: GuestMessageCreate,
    request: Request,
    db: Session,
):
    client_ip = get_client_ip(request)
    public_form_limiter.check(f"wish:{slug}:{client_ip}")

    inv = db.query(Invitation).filter(Invitation.slug == slug, Invitation.status == "published").first()
    if not inv:
        raise AppException(status_code=404, message="Published invitation not found.", code="INVITATION_NOT_FOUND")

    clean_name = (payload.guest_name or "").strip()
    clean_msg = (payload.message or "").strip()
    if len(clean_name) < 2 or len(clean_msg) < 3:
        raise AppException(status_code=400, message="Please enter your name and wedding wish.", code="INVALID_WISH")

    is_spam = _contains_spam(clean_msg) or _contains_spam(clean_name)
    msg = GuestMessage(
        invitation_id=inv.id,
        guest_name=clean_name,
        message=clean_msg,
        status="pending" if is_spam else "approved",
        is_flagged=is_spam,
        ip_address=client_ip,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return success_response(
        data=GuestMessageSchema.model_validate(msg).model_dump(mode="json"),
        message="Your wish has been submitted for review." if is_spam else "Your blessing has been posted!",
    )


@router.post("/invitations/{slug}/messages", status_code=status.HTTP_201_CREATED)
def submit_public_message(
    slug: str,
    payload: GuestMessageCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    return _create_guest_wish_internal(slug, payload, request, db)


@router.post("/invitations/{slug}/wishes", status_code=status.HTTP_201_CREATED)
def submit_public_wish(
    slug: str,
    payload: GuestMessageCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    return _create_guest_wish_internal(slug, payload, request, db)
