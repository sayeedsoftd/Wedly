from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.responses import success_response
from app.db.session import get_db
from app.models.models import (
    EventAttendance,
    GuestMessage,
    Invitation,
    InvitationGuest,
    InvitationVisit,
    RsvpResponse,
    User,
)
from app.schemas.schemas import InvitationListItem
from app.services.email_service import is_smtp_configured

router = APIRouter(prefix="/dashboard", tags=["User Dashboard"])


def _build_user_overview_data(current_user: User, db: Session) -> dict:
    invitations = (
        db.query(Invitation)
        .options(joinedload(Invitation.template))
        .filter(Invitation.user_id == current_user.id)
        .all()
    )
    inv_ids = [inv.id for inv in invitations]
    inv_title_map = {inv.id: inv.title for inv in invitations}

    total_invitations = len(invitations)
    published_invitations = sum(1 for inv in invitations if inv.status == "published")
    draft_invitations = sum(1 for inv in invitations if inv.status == "draft")
    archived_invitations = sum(1 for inv in invitations if inv.status == "archived")
    total_visitors = sum(inv.views_count or 0 for inv in invitations)

    rsvps = []
    messages = []
    visits = []
    guests = []
    if inv_ids:
        rsvps = (
            db.query(RsvpResponse)
            .filter(RsvpResponse.invitation_id.in_(inv_ids))
            .order_by(RsvpResponse.created_at.desc())
            .all()
        )
        messages = (
            db.query(GuestMessage)
            .filter(GuestMessage.invitation_id.in_(inv_ids))
            .order_by(GuestMessage.created_at.desc())
            .all()
        )
        visits = (
            db.query(InvitationVisit)
            .filter(InvitationVisit.invitation_id.in_(inv_ids))
            .order_by(InvitationVisit.visited_at.asc())
            .all()
        )
        guests = (
            db.query(InvitationGuest)
            .filter(InvitationGuest.invitation_id.in_(inv_ids))
            .all()
        )

    accepted = [r for r in rsvps if r.attendance_status == "accepts"]
    declined = [r for r in rsvps if r.attendance_status == "declines"]
    maybe = [r for r in rsvps if r.attendance_status == "maybe"]

    unique_visitors = len({v.visitor_token for v in visits if v.visitor_token})
    device_breakdown = {"mobile": 0, "tablet": 0, "desktop": 0}
    referrer_counts: dict[str, int] = {}
    visits_by_day: dict[str, int] = {}
    for v in visits:
        cat = v.device_category if v.device_category in device_breakdown else "desktop"
        device_breakdown[cat] += 1
        ref = v.referrer or "Direct"
        referrer_counts[ref] = referrer_counts.get(ref, 0) + 1
        if v.visited_at:
            day = v.visited_at.date().isoformat()
            visits_by_day[day] = visits_by_day.get(day, 0) + 1

    invitations_by_day: dict[str, int] = {}
    for inv in invitations:
        if inv.created_at:
            day = inv.created_at.date().isoformat()
            invitations_by_day[day] = invitations_by_day.get(day, 0) + 1

    top_referrers = [
        {"referrer": k, "count": count}
        for k, count in sorted(referrer_counts.items(), key=lambda kv: kv[1], reverse=True)[:5]
    ]

    accepted_guests_count = sum(r.num_attendees for r in accepted)
    declined_guests_count = sum(r.num_attendees for r in declined)
    maybe_guests_count = sum(r.num_attendees for r in maybe)

    recent_invitations = sorted(invitations, key=lambda x: x.created_at, reverse=True)[:4]
    recently_edited = sorted(invitations, key=lambda x: x.updated_at, reverse=True)[:4]
    recent_rsvps = [
        {
            "id": r.id,
            "invitation_id": r.invitation_id,
            "invitation_title": inv_title_map.get(r.invitation_id, "Invitation"),
            "guest_name": r.guest_name,
            "attendance_status": r.attendance_status,
            "num_attendees": r.num_attendees,
            "created_at": r.created_at.isoformat(),
        }
        for r in rsvps[:6]
    ]

    return {
        "total_invitations": total_invitations,
        "published_invitations": published_invitations,
        "draft_invitations": draft_invitations,
        "archived_invitations": archived_invitations,
        "total_visitors": total_visitors,
        "unique_visitors": unique_visitors,
        "device_breakdown": device_breakdown,
        "top_referrers": top_referrers,
        "total_rsvp_responses": len(rsvps),
        "accepted_guests": accepted_guests_count,
        "accepted_responses": len(accepted),
        "declined_responses": len(declined),
        "pending_responses": len(maybe),
        "total_messages": len(messages),
        "total_manual_guests": len(guests),
        "smtp_configured": is_smtp_configured(),
        "charts": {
            "invitations_over_time": [
                {"date": k, "count": val} for k, val in sorted(invitations_by_day.items(), key=lambda kv: kv[0])
            ],
            "rsvp_distribution": [
                {"status": "accepts", "label": "Accepted", "count": len(accepted), "guests": accepted_guests_count},
                {"status": "maybe", "label": "Maybe", "count": len(maybe), "guests": maybe_guests_count},
                {"status": "declines", "label": "Declined", "count": len(declined), "guests": declined_guests_count},
            ],
            "visits_over_time": [
                {"date": k, "count": val} for k, val in sorted(visits_by_day.items(), key=lambda kv: kv[0])
            ],
            "guest_attendance": [
                {"label": "Expected Guests", "count": accepted_guests_count},
                {"label": "Maybe Seats", "count": maybe_guests_count},
                {"label": "Declined", "count": declined_guests_count},
            ],
        },
        "recent_invitations": [
            InvitationListItem.model_validate(inv).model_dump(mode="json") for inv in recent_invitations
        ],
        "recently_edited": [
            InvitationListItem.model_validate(inv).model_dump(mode="json") for inv in recently_edited
        ],
        "recent_rsvps": recent_rsvps,
    }


@router.get("/analytics")
def get_dashboard_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return success_response(data=_build_user_overview_data(current_user, db))


@router.get("/overview")
def get_dashboard_overview(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return success_response(data=_build_user_overview_data(current_user, db))


@router.get("/activity")
def get_dashboard_activity(
    limit: int = Query(20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invitations = (
        db.query(Invitation)
        .filter(Invitation.user_id == current_user.id)
        .order_by(Invitation.updated_at.desc())
        .all()
    )
    inv_ids = [inv.id for inv in invitations]
    activities = []

    for inv in invitations:
        activities.append(
            {
                "id": f"inv-create-{inv.id}",
                "action_type": "invitation_created",
                "title": "Invitation created",
                "description": f"Created \"{inv.title}\" ({inv.groom_name} & {inv.bride_name})",
                "invitation_id": inv.id,
                "invitation_slug": inv.slug,
                "created_at": inv.created_at.isoformat(),
            }
        )
        if inv.updated_at and inv.created_at and (inv.updated_at - inv.created_at).total_seconds() > 2:
            activities.append(
                {
                    "id": f"inv-edit-{inv.id}",
                    "action_type": "invitation_edited",
                    "title": "Invitation updated",
                    "description": f"Saved changes to \"{inv.title}\"",
                    "invitation_id": inv.id,
                    "invitation_slug": inv.slug,
                    "created_at": inv.updated_at.isoformat(),
                }
            )
        if inv.published_at and inv.status == "published":
            activities.append(
                {
                    "id": f"inv-pub-{inv.id}",
                    "action_type": "invitation_published",
                    "title": "Invitation published",
                    "description": f"Published \"{inv.title}\" live at /invite/{inv.slug}",
                    "invitation_id": inv.id,
                    "invitation_slug": inv.slug,
                    "created_at": inv.published_at.isoformat(),
                }
            )

    if inv_ids:
        rsvps = (
            db.query(RsvpResponse, Invitation.title, Invitation.slug)
            .join(Invitation, RsvpResponse.invitation_id == Invitation.id)
            .filter(Invitation.id.in_(inv_ids))
            .order_by(RsvpResponse.created_at.desc())
            .limit(15)
            .all()
        )
        for r, title, slug in rsvps:
            activities.append(
                {
                    "id": f"rsvp-{r.id}",
                    "action_type": "rsvp_received",
                    "title": "RSVP received",
                    "description": f"{r.guest_name} responded {r.attendance_status} ({r.num_attendees} guest(s)) on \"{title}\"",
                    "invitation_id": r.invitation_id,
                    "invitation_slug": slug,
                    "created_at": r.created_at.isoformat(),
                }
            )

        wishes = (
            db.query(GuestMessage, Invitation.title, Invitation.slug)
            .join(Invitation, GuestMessage.invitation_id == Invitation.id)
            .filter(Invitation.id.in_(inv_ids))
            .order_by(GuestMessage.created_at.desc())
            .limit(15)
            .all()
        )
        for m, title, slug in wishes:
            activities.append(
                {
                    "id": f"wish-{m.id}",
                    "action_type": "wish_received",
                    "title": "Guest wish received",
                    "description": f"{m.guest_name} left a blessing on \"{title}\"",
                    "invitation_id": m.invitation_id,
                    "invitation_slug": slug,
                    "created_at": m.created_at.isoformat(),
                }
            )

    activities.sort(key=lambda item: item["created_at"], reverse=True)
    return success_response(data=activities[:limit])


@router.get("/rsvps")
def list_all_user_rsvps(
    invitation_id: int | None = Query(None),
    attendance_status: str | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(RsvpResponse, Invitation.title, Invitation.slug)
        .join(Invitation, RsvpResponse.invitation_id == Invitation.id)
        .options(joinedload(RsvpResponse.event_attendances).joinedload(EventAttendance.event))
        .filter(Invitation.user_id == current_user.id)
    )
    if invitation_id is not None:
        query = query.filter(Invitation.id == invitation_id)
    if attendance_status and attendance_status != "all":
        query = query.filter(RsvpResponse.attendance_status == attendance_status)

    rows = query.order_by(RsvpResponse.created_at.desc()).all()
    items = [
        {
            "id": r.id,
            "invitation_id": r.invitation_id,
            "invitation_title": title,
            "invitation_slug": slug,
            "guest_name": r.guest_name,
            "email": r.email,
            "phone": r.phone,
            "attendance_status": r.attendance_status,
            "num_attendees": r.num_attendees,
            "dietary_preferences": r.dietary_preferences,
            "message": r.message,
            "event_attendances": [
                {
                    "id": ea.id,
                    "event_id": ea.event_id,
                    "event_title": ea.event.title if ea.event else f"Event #{ea.event_id}",
                    "attendance_status": ea.attendance_status,
                    "num_attendees": ea.num_attendees,
                }
                for ea in (r.event_attendances or [])
            ],
            "created_at": r.created_at.isoformat(),
        }
        for r, title, slug in rows
    ]
    return success_response(data=items)


@router.get("/notifications")
def get_dashboard_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recent_rsvps = (
        db.query(RsvpResponse, Invitation.title)
        .join(Invitation, RsvpResponse.invitation_id == Invitation.id)
        .filter(Invitation.user_id == current_user.id)
        .order_by(RsvpResponse.created_at.desc())
        .limit(10)
        .all()
    )
    recent_wishes = (
        db.query(GuestMessage, Invitation.title)
        .join(Invitation, GuestMessage.invitation_id == Invitation.id)
        .filter(Invitation.user_id == current_user.id)
        .order_by(GuestMessage.created_at.desc())
        .limit(10)
        .all()
    )
    events = []
    for r, inv_title in recent_rsvps:
        events.append(
            {
                "id": f"rsvp-{r.id}",
                "type": "rsvp",
                "invitation_id": r.invitation_id,
                "invitation_title": inv_title,
                "guest_name": r.guest_name,
                "status": r.attendance_status,
                "summary": f"{r.guest_name} responded '{r.attendance_status}' ({r.num_attendees} guest(s))",
                "created_at": r.created_at.isoformat(),
            }
        )
    for m, inv_title in recent_wishes:
        events.append(
            {
                "id": f"wish-{m.id}",
                "type": "wish",
                "invitation_id": m.invitation_id,
                "invitation_title": inv_title,
                "guest_name": m.guest_name,
                "status": m.status,
                "summary": f"{m.guest_name} left a wedding wish ({m.status})",
                "created_at": m.created_at.isoformat(),
            }
        )
    events.sort(key=lambda x: x["created_at"], reverse=True)
    return success_response(
        data={
            "smtp_configured": is_smtp_configured(),
            "notifications": events[:15],
        }
    )


@router.get("/messages")
def list_all_user_messages(
    invitation_id: int | None = Query(None),
    status_filter: str | None = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(GuestMessage, Invitation.title, Invitation.slug)
        .join(Invitation, GuestMessage.invitation_id == Invitation.id)
        .filter(Invitation.user_id == current_user.id)
    )
    if invitation_id is not None:
        query = query.filter(Invitation.id == invitation_id)
    if status_filter and status_filter != "all":
        query = query.filter(GuestMessage.status == status_filter)

    rows = query.order_by(GuestMessage.created_at.desc()).all()
    items = [
        {
            "id": m.id,
            "invitation_id": m.invitation_id,
            "invitation_title": title,
            "invitation_slug": slug,
            "guest_name": m.guest_name,
            "message": m.message,
            "status": m.status,
            "is_flagged": m.is_flagged,
            "created_at": m.created_at.isoformat(),
        }
        for m, title, slug in rows
    ]
    return success_response(data=items)
