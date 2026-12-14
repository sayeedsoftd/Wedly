import csv
import io
import re
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.responses import AppException, paginated_response, success_response
from app.db.session import get_db
from app.models.models import (
    EventAttendance,
    GuestGroup,
    GuestMessage,
    Invitation,
    InvitationEvent,
    InvitationGuest,
    RsvpResponse,
    User,
)
from app.schemas.schemas import (
    GuestCsvImportRequest,
    GuestGroupCreate,
    GuestGroupSchema,
    GuestMessageSchema,
    InvitationGuestSchema,
    InvitationGuestWrite,
    RsvpSchema,
    RsvpUpdate,
    strip_html,
    validate_optional_phone,
)
from app.services.invitation_service import get_invitation_or_404

router = APIRouter(prefix="/invitations", tags=["RSVP & Guest Management"])

DEFAULT_GUEST_GROUPS = ["Family", "Friends", "Relatives", "Colleagues", "Other"]
EMAIL_SIMPLE_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _csv_safe(val: Any) -> str:
    text = "" if val is None else str(val)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


def _ensure_default_groups(db: Session, invitation_id: int) -> List[GuestGroup]:
    existing = db.query(GuestGroup).filter(GuestGroup.invitation_id == invitation_id).order_by(GuestGroup.id).all()
    if existing:
        return existing
    created = []
    for name in DEFAULT_GUEST_GROUPS:
        g = GuestGroup(invitation_id=invitation_id, name=name)
        db.add(g)
        created.append(g)
    db.commit()
    for g in created:
        db.refresh(g)
    return created


def _resolve_or_create_group(
    db: Session,
    invitation_id: int,
    group_id: Optional[int],
    group_name: Optional[str],
) -> tuple[Optional[int], str]:
    _ensure_default_groups(db, invitation_id)
    if group_id is not None:
        g = db.query(GuestGroup).filter(GuestGroup.id == group_id, GuestGroup.invitation_id == invitation_id).first()
        if g:
            return g.id, g.name
    clean_name = (group_name or "Other").strip()[:80] or "Other"
    g = (
        db.query(GuestGroup)
        .filter(GuestGroup.invitation_id == invitation_id, func.lower(GuestGroup.name) == clean_name.lower())
        .first()
    )
    if not g:
        g = GuestGroup(invitation_id=invitation_id, name=clean_name)
        db.add(g)
        db.flush()
    return g.id, g.name


# ---------- Owner RSVP Management & Analytics ----------
@router.get("/{invitation_id}/rsvp")
def list_invitation_rsvp_responses(
    invitation_id: int,
    search: Optional[str] = Query(None),
    attendance_status: Optional[str] = Query(None, alias="status"),
    sort_by: str = Query("created_at"),
    sort_dir: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    query = (
        db.query(RsvpResponse)
        .options(joinedload(RsvpResponse.event_attendances))
        .filter(RsvpResponse.invitation_id == inv.id)
    )
    if attendance_status and attendance_status != "all":
        query = query.filter(RsvpResponse.attendance_status == attendance_status)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                RsvpResponse.guest_name.ilike(term),
                RsvpResponse.email.ilike(term),
                RsvpResponse.phone.ilike(term),
                RsvpResponse.message.ilike(term),
            )
        )

    sort_col_map = {
        "guest_name": RsvpResponse.guest_name,
        "num_attendees": RsvpResponse.num_attendees,
        "attendance_status": RsvpResponse.attendance_status,
        "created_at": RsvpResponse.created_at,
    }
    sort_col = sort_col_map.get(sort_by, RsvpResponse.created_at)
    query = query.order_by(sort_col.asc() if sort_dir == "asc" else sort_col.desc())

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    serialized = [RsvpSchema.model_validate(item).model_dump(mode="json") for item in items]

    all_rows = db.query(RsvpResponse).filter(RsvpResponse.invitation_id == inv.id).all()
    accepted = [r for r in all_rows if r.attendance_status == "accepts"]
    declined = [r for r in all_rows if r.attendance_status == "declines"]
    maybe = [r for r in all_rows if r.attendance_status == "maybe"]

    return {
        "success": True,
        "message": "Success",
        "data": serialized,
        "summary": {
            "total_responses": len(all_rows),
            "accepted_responses": len(accepted),
            "declined_responses": len(declined),
            "maybe_responses": len(maybe),
            "total_expected_guests": sum(r.num_attendees for r in accepted),
        },
        "meta": {
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": max(1, (total + page_size - 1) // page_size),
        },
    }


@router.get("/{invitation_id}/rsvp/analytics")
def get_invitation_rsvp_analytics(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    responses = (
        db.query(RsvpResponse)
        .options(joinedload(RsvpResponse.event_attendances))
        .filter(RsvpResponse.invitation_id == inv.id)
        .order_by(RsvpResponse.created_at.asc())
        .all()
    )

    accepted = [r for r in responses if r.attendance_status == "accepts"]
    declined = [r for r in responses if r.attendance_status == "declines"]
    maybe = [r for r in responses if r.attendance_status == "maybe"]

    timeline_map: Dict[str, Dict[str, int]] = {}
    for r in responses:
        day_key = r.created_at.date().isoformat() if r.created_at else "unknown"
        if day_key not in timeline_map:
            timeline_map[day_key] = {"accepts": 0, "declines": 0, "maybe": 0, "total": 0}
        if r.attendance_status in timeline_map[day_key]:
            timeline_map[day_key][r.attendance_status] += 1
        timeline_map[day_key]["total"] += 1

    responses_over_time = [
        {"date": k, **v} for k, v in sorted(timeline_map.items(), key=lambda kv: kv[0])
    ]

    events = (
        db.query(InvitationEvent)
        .filter(InvitationEvent.invitation_id == inv.id)
        .order_by(InvitationEvent.sort_order)
        .all()
    )
    event_attendance_rows = (
        db.query(EventAttendance)
        .filter(EventAttendance.invitation_id == inv.id)
        .all()
    )
    event_breakdown = []
    for ev in events:
        ev_rows = [ea for ea in event_attendance_rows if ea.event_id == ev.id]
        ev_acc = [ea for ea in ev_rows if ea.attendance_status == "accepts"]
        event_breakdown.append(
            {
                "event_id": ev.id,
                "title": ev.title,
                "event_type": ev.event_type,
                "accepts": len(ev_acc),
                "declines": sum(1 for ea in ev_rows if ea.attendance_status == "declines"),
                "maybe": sum(1 for ea in ev_rows if ea.attendance_status == "maybe"),
                "expected_guests": sum(ea.num_attendees for ea in ev_acc),
            }
        )

    return success_response(
        data={
            "invitation_id": inv.id,
            "total_responses": len(responses),
            "accepted_responses": len(accepted),
            "declined_responses": len(declined),
            "maybe_responses": len(maybe),
            "total_expected_guests": sum(r.num_attendees for r in accepted),
            "declined_guests": sum(r.num_attendees for r in declined),
            "maybe_guests": sum(r.num_attendees for r in maybe),
            "attendance_distribution": [
                {"status": "accepts", "label": "Accepted", "count": len(accepted), "guests": sum(r.num_attendees for r in accepted)},
                {"status": "maybe", "label": "Maybe", "count": len(maybe), "guests": sum(r.num_attendees for r in maybe)},
                {"status": "declines", "label": "Declined", "count": len(declined), "guests": sum(r.num_attendees for r in declined)},
            ],
            "responses_over_time": responses_over_time,
            "event_breakdown": event_breakdown,
        }
    )


@router.put("/{invitation_id}/rsvp/{response_id}")
def update_rsvp_response(
    invitation_id: int,
    response_id: int,
    payload: RsvpUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    rsvp = (
        db.query(RsvpResponse)
        .options(joinedload(RsvpResponse.event_attendances))
        .filter(RsvpResponse.id == response_id, RsvpResponse.invitation_id == inv.id)
        .first()
    )
    if not rsvp:
        raise AppException(status_code=404, message="RSVP response not found.", code="RSVP_NOT_FOUND")

    if payload.attendance_status is not None:
        rsvp.attendance_status = payload.attendance_status
        if payload.attendance_status == "declines" and payload.num_attendees is None:
            rsvp.num_attendees = 1
    if payload.num_attendees is not None:
        rsvp.num_attendees = 1 if rsvp.attendance_status == "declines" else payload.num_attendees
    if payload.dietary_preferences is not None:
        rsvp.dietary_preferences = payload.dietary_preferences or None
    if payload.message is not None:
        rsvp.message = payload.message or None

    if rsvp.guest_id:
        guest = db.query(InvitationGuest).filter(InvitationGuest.id == rsvp.guest_id).first()
        if guest:
            guest.rsvp_status = rsvp.attendance_status

    db.commit()
    db.refresh(rsvp)
    return success_response(
        data=RsvpSchema.model_validate(rsvp).model_dump(mode="json"),
        message="RSVP response updated.",
    )


@router.delete("/{invitation_id}/rsvp/{response_id}")
def delete_rsvp_response(
    invitation_id: int,
    response_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    rsvp = (
        db.query(RsvpResponse)
        .filter(RsvpResponse.id == response_id, RsvpResponse.invitation_id == inv.id)
        .first()
    )
    if not rsvp:
        raise AppException(status_code=404, message="RSVP response not found.", code="RSVP_NOT_FOUND")
    db.delete(rsvp)
    db.commit()
    return success_response(message="RSVP response deleted.")


# ---------- Owner Wishes View ----------
@router.get("/{invitation_id}/wishes")
def list_invitation_wishes(
    invitation_id: int,
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    query = db.query(GuestMessage).filter(GuestMessage.invitation_id == inv.id)
    if status_filter and status_filter != "all":
        query = query.filter(GuestMessage.status == status_filter)
    rows = query.order_by(GuestMessage.created_at.desc()).all()
    return success_response(data=[GuestMessageSchema.model_validate(m).model_dump(mode="json") for m in rows])


# ---------- Guest Groups & Manual Guest List ----------
@router.get("/{invitation_id}/guest-groups")
def list_guest_groups(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    groups = _ensure_default_groups(db, inv.id)
    return success_response(data=[GuestGroupSchema.model_validate(g).model_dump(mode="json") for g in groups])


@router.post("/{invitation_id}/guest-groups", status_code=status.HTTP_201_CREATED)
def create_guest_group(
    invitation_id: int,
    payload: GuestGroupCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    _ensure_default_groups(db, inv.id)
    clean_name = payload.name.strip()
    existing = (
        db.query(GuestGroup)
        .filter(GuestGroup.invitation_id == inv.id, func.lower(GuestGroup.name) == clean_name.lower())
        .first()
    )
    if existing:
        raise AppException(status_code=409, message="Guest group already exists.", code="DUPLICATE_GROUP")
    group = GuestGroup(invitation_id=inv.id, name=clean_name, description=payload.description)
    db.add(group)
    db.commit()
    db.refresh(group)
    return success_response(
        data=GuestGroupSchema.model_validate(group).model_dump(mode="json"),
        message="Guest group created.",
    )


@router.delete("/{invitation_id}/guest-groups/{group_id}")
def delete_guest_group(
    invitation_id: int,
    group_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    group = db.query(GuestGroup).filter(GuestGroup.id == group_id, GuestGroup.invitation_id == inv.id).first()
    if not group:
        raise AppException(status_code=404, message="Guest group not found.", code="GROUP_NOT_FOUND")
    db.query(InvitationGuest).filter(InvitationGuest.group_id == group.id).update(
        {"group_id": None, "group_name": "Other"}, synchronize_session=False
    )
    db.delete(group)
    db.commit()
    return success_response(message="Guest group deleted.")


@router.get("/{invitation_id}/guests")
def list_invitation_guests(
    invitation_id: int,
    search: Optional[str] = Query(None),
    group_name: Optional[str] = Query(None),
    rsvp_status: Optional[str] = Query(None),
    invitation_status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    groups = _ensure_default_groups(db, inv.id)

    query = db.query(InvitationGuest).filter(InvitationGuest.invitation_id == inv.id)
    if group_name and group_name != "all":
        query = query.filter(func.lower(InvitationGuest.group_name) == group_name.strip().lower())
    if rsvp_status and rsvp_status != "all":
        query = query.filter(InvitationGuest.rsvp_status == rsvp_status)
    if invitation_status and invitation_status != "all":
        query = query.filter(InvitationGuest.invitation_status == invitation_status)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                InvitationGuest.name.ilike(term),
                InvitationGuest.email.ilike(term),
                InvitationGuest.phone.ilike(term),
                InvitationGuest.group_name.ilike(term),
            )
        )

    query = query.order_by(InvitationGuest.created_at.desc())
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    all_guests = db.query(InvitationGuest).filter(InvitationGuest.invitation_id == inv.id).all()
    resp = paginated_response(
        items=[InvitationGuestSchema.model_validate(g).model_dump(mode="json") for g in items],
        total=total,
        page=page,
        page_size=page_size,
    )
    resp["groups"] = [GuestGroupSchema.model_validate(gr).model_dump(mode="json") for gr in groups]
    resp["summary"] = {
        "total_guests": len(all_guests),
        "total_seats": sum(g.max_guests for g in all_guests),
        "invited_count": sum(1 for g in all_guests if g.invitation_status == "invited"),
        "accepted_count": sum(1 for g in all_guests if g.rsvp_status == "accepts"),
        "pending_count": sum(1 for g in all_guests if g.rsvp_status == "pending"),
    }
    return resp


@router.post("/{invitation_id}/guests", status_code=status.HTTP_201_CREATED)
def add_invitation_guest(
    invitation_id: int,
    payload: InvitationGuestWrite,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    gid, gname = _resolve_or_create_group(db, inv.id, payload.group_id, payload.group_name)
    guest = InvitationGuest(
        invitation_id=inv.id,
        group_id=gid,
        name=payload.name.strip(),
        email=str(payload.email) if payload.email else None,
        phone=payload.phone,
        group_name=gname,
        max_guests=payload.max_guests,
        invitation_status=payload.invitation_status,
        rsvp_status=payload.rsvp_status,
        dietary_preferences=payload.dietary_preferences,
        notes=payload.notes,
    )
    db.add(guest)
    db.commit()
    db.refresh(guest)
    return success_response(
        data=InvitationGuestSchema.model_validate(guest).model_dump(mode="json"),
        message="Guest added to your list.",
    )


@router.put("/{invitation_id}/guests/{guest_id}")
def update_invitation_guest(
    invitation_id: int,
    guest_id: int,
    payload: InvitationGuestWrite,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    guest = db.query(InvitationGuest).filter(InvitationGuest.id == guest_id, InvitationGuest.invitation_id == inv.id).first()
    if not guest:
        raise AppException(status_code=404, message="Guest not found.", code="GUEST_NOT_FOUND")

    gid, gname = _resolve_or_create_group(db, inv.id, payload.group_id, payload.group_name)
    guest.group_id = gid
    guest.group_name = gname
    guest.name = payload.name.strip()
    guest.email = str(payload.email) if payload.email else None
    guest.phone = payload.phone
    guest.max_guests = payload.max_guests
    guest.invitation_status = payload.invitation_status
    guest.rsvp_status = payload.rsvp_status
    guest.dietary_preferences = payload.dietary_preferences
    guest.notes = payload.notes
    db.commit()
    db.refresh(guest)
    return success_response(
        data=InvitationGuestSchema.model_validate(guest).model_dump(mode="json"),
        message="Guest updated.",
    )


@router.delete("/{invitation_id}/guests/{guest_id}")
def delete_invitation_guest(
    invitation_id: int,
    guest_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    guest = db.query(InvitationGuest).filter(InvitationGuest.id == guest_id, InvitationGuest.invitation_id == inv.id).first()
    if not guest:
        raise AppException(status_code=404, message="Guest not found.", code="GUEST_NOT_FOUND")
    db.delete(guest)
    db.commit()
    return success_response(message="Guest removed.")


@router.post("/{invitation_id}/guests/import-csv")
async def import_guests_csv(
    invitation_id: int,
    request: Request,
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    _ensure_default_groups(db, inv.id)

    raw_csv = ""
    if file is not None:
        raw_bytes = await file.read()
        if len(raw_bytes) > 2 * 1024 * 1024:
            raise AppException(status_code=400, message="CSV file must be 2 MB or smaller.", code="CSV_TOO_LARGE")
        try:
            raw_csv = raw_bytes.decode("utf-8-sig")
        except UnicodeDecodeError:
            raw_csv = raw_bytes.decode("latin-1", errors="ignore")
    else:
        try:
            body = await request.json()
            parsed = GuestCsvImportRequest.model_validate(body)
            raw_csv = parsed.csv_text
        except Exception:
            raise AppException(status_code=400, message="Provide a CSV file or csv_text payload.", code="INVALID_CSV_PAYLOAD")

    reader = csv.DictReader(io.StringIO(raw_csv.strip()))
    if not reader.fieldnames:
        raise AppException(status_code=400, message="CSV header row is missing.", code="EMPTY_CSV")

    imported: List[InvitationGuest] = []
    errors: List[str] = []

    for row_num, row in enumerate(reader, start=2):
        norm = {str(k).strip().lower().replace(" ", "_"): (v or "").strip() for k, v in row.items() if k is not None}
        name = strip_html(norm.get("name") or norm.get("guest_name") or norm.get("full_name") or "")
        if not name or len(name) < 2:
            errors.append(f"Row {row_num}: Missing valid guest name.")
            continue

        email = norm.get("email") or norm.get("email_address") or None
        if email and not EMAIL_SIMPLE_RE.match(email):
            errors.append(f"Row {row_num}: Invalid email '{email}'.")
            continue

        phone_raw = norm.get("phone") or norm.get("phone_number") or None
        try:
            phone = validate_optional_phone(phone_raw) if phone_raw else None
        except ValueError:
            errors.append(f"Row {row_num}: Invalid phone '{phone_raw}'.")
            continue

        group_name = norm.get("group") or norm.get("group_name") or "Other"
        gid, resolved_group = _resolve_or_create_group(db, inv.id, None, group_name)

        max_guests_raw = norm.get("max_guests") or norm.get("guests") or norm.get("party_size") or "1"
        try:
            max_guests = max(1, min(20, int(max_guests_raw)))
        except ValueError:
            max_guests = 1

        inv_status = norm.get("invitation_status") or "not_invited"
        if inv_status not in ("not_invited", "invited"):
            inv_status = "not_invited"

        rsvp_status = norm.get("rsvp_status") or norm.get("attendance") or "pending"
        if rsvp_status not in ("pending", "accepts", "declines", "maybe"):
            rsvp_status = "pending"

        dietary = strip_html(norm.get("dietary_preferences") or norm.get("dietary") or "") or None
        notes = strip_html(norm.get("notes") or "") or None

        guest = InvitationGuest(
            invitation_id=inv.id,
            group_id=gid,
            group_name=resolved_group,
            name=name[:150],
            email=email,
            phone=phone,
            max_guests=max_guests,
            invitation_status=inv_status,
            rsvp_status=rsvp_status,
            dietary_preferences=dietary[:255] if dietary else None,
            notes=notes,
        )
        db.add(guest)
        imported.append(guest)

    db.commit()
    for g in imported:
        db.refresh(g)

    return success_response(
        data={
            "imported_count": len(imported),
            "skipped_count": len(errors),
            "errors": errors[:20],
            "guests": [InvitationGuestSchema.model_validate(g).model_dump(mode="json") for g in imported],
        },
        message=f"Imported {len(imported)} guest(s).",
    )


@router.get("/{invitation_id}/guests/export-csv")
def export_guests_csv(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    guests = (
        db.query(InvitationGuest)
        .filter(InvitationGuest.invitation_id == inv.id)
        .order_by(InvitationGuest.created_at.asc())
        .all()
    )

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["Name", "Email", "Phone", "Group", "Max Guests", "Invitation Status", "RSVP Status", "Dietary Preferences", "Notes"]
    )
    for g in guests:
        writer.writerow(
            [
                _csv_safe(g.name),
                _csv_safe(g.email or ""),
                _csv_safe(g.phone or ""),
                _csv_safe(g.group_name or "Other"),
                g.max_guests,
                _csv_safe(g.invitation_status),
                _csv_safe(g.rsvp_status),
                _csv_safe(g.dietary_preferences or ""),
                _csv_safe(g.notes or ""),
            ]
        )

    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="wedly-{inv.slug}-guests.csv"'},
    )
