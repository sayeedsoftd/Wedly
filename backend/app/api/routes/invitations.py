from copy import deepcopy
from datetime import datetime, timedelta, timezone
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.responses import AppException, paginated_response, success_response
from app.db.session import get_db
from app.models.models import (
    GuestMessage,
    Invitation,
    InvitationEvent,
    InvitationPage,
    InvitationPhoto,
    InvitationVisit,
    RsvpResponse,
    Template,
    User,
)
from app.schemas.schemas import (
    InvitationCreate,
    InvitationDesignUpdate,
    InvitationDetail,
    InvitationEventSchema,
    InvitationEventWrite,
    InvitationListItem,
    InvitationPageCreate,
    InvitationPageSchema,
    InvitationPageUpdate,
    InvitationPhotoCreate,
    InvitationPhotoSchema,
    InvitationPhotoUpdate,
    InvitationUpdate,
    GuestMessageModeration,
    GuestMessageSchema,
    ReorderIdsRequest,
    RsvpSchema,
)
from app.services.cloudinary_service import delete_cloudinary_asset
from app.services.invitation_service import (
    assert_unique_custom_slug,
    create_invitation_from_template,
    generate_unique_slug,
    get_invitation_or_404,
)

router = APIRouter(prefix="/invitations", tags=["Invitations"])


@router.get("")
def list_my_invitations(
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    sort_by: str = Query("updated_at"),
    sort_dir: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Invitation)
        .options(joinedload(Invitation.template))
        .filter(Invitation.user_id == current_user.id)
    )
    if status_filter and status_filter != "all":
        query = query.filter(Invitation.status == status_filter)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Invitation.title.ilike(term),
                Invitation.groom_name.ilike(term),
                Invitation.bride_name.ilike(term),
                Invitation.slug.ilike(term),
                Invitation.wedding_title.ilike(term),
            )
        )

    sort_col_map = {
        "updated_at": Invitation.updated_at,
        "created_at": Invitation.created_at,
        "title": Invitation.title,
        "wedding_date": Invitation.wedding_date,
        "views_count": Invitation.views_count,
    }
    sort_col = sort_col_map.get(sort_by, Invitation.updated_at)
    query = query.order_by(sort_col.asc() if sort_dir == "asc" else sort_col.desc())
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    serialized = [InvitationListItem.model_validate(inv).model_dump(mode="json") for inv in items]
    return paginated_response(items=serialized, total=total, page=page, page_size=page_size)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_invitation(
    payload: InvitationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    template = None
    if payload.template_id is not None:
        tpl_query = db.query(Template).options(joinedload(Template.pages)).filter(Template.id == payload.template_id)
        if current_user.role != "admin":
            tpl_query = tpl_query.filter(Template.is_published == True)  # noqa: E712
        template = tpl_query.first()
        if not template:
            raise AppException(status_code=404, message="Selected template not found.", code="TEMPLATE_NOT_FOUND")

    inv = create_invitation_from_template(
        db=db,
        owner=current_user,
        template=template,
        title=payload.title,
        custom_slug=payload.slug,
        groom_name=payload.groom_name,
        bride_name=payload.bride_name,
        wedding_date=payload.wedding_date,
    )
    return success_response(
        data=InvitationDetail.model_validate(inv).model_dump(mode="json"),
        message="Invitation created successfully.",
    )


@router.get("/{invitation_id}")
def get_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    return success_response(data=InvitationDetail.model_validate(inv).model_dump(mode="json"))


@router.get("/{invitation_id}/design")
def get_invitation_design(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    return success_response(data=InvitationDetail.model_validate(inv).model_dump(mode="json"))


@router.put("/{invitation_id}/design")
def save_invitation_design(
    invitation_id: int,
    payload: InvitationDesignUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)

    if payload.slug is not None and payload.slug.strip() != inv.slug:
        inv.slug = assert_unique_custom_slug(db, payload.slug, exclude_id=inv.id)

    for field in [
        "title",
        "groom_name",
        "bride_name",
        "groom_parents",
        "bride_parents",
        "couple_intro",
        "wedding_title",
        "custom_message",
        "wedding_date",
        "theme_config_json",
        "design_json",
    ]:
        val = getattr(payload, field)
        if val is not None:
            setattr(inv, field, val)

    if payload.pages is not None and len(payload.pages) > 0:
        existing_map = {p.id: p for p in inv.pages}
        kept_ids = set()

        for idx, page_in in enumerate(payload.pages, start=1):
            if page_in.id and page_in.id in existing_map:
                page_obj = existing_map[page_in.id]
                page_obj.page_order = page_in.page_order or idx
                page_obj.page_type = page_in.page_type
                page_obj.title = page_in.title
                page_obj.content_json = page_in.content_json
                page_obj.style_json = page_in.style_json
                page_obj.background_json = page_in.background_json
                page_obj.is_visible = page_in.is_visible
                kept_ids.add(page_obj.id)
            else:
                new_page = InvitationPage(
                    invitation_id=inv.id,
                    page_order=page_in.page_order or idx,
                    page_type=page_in.page_type,
                    title=page_in.title,
                    content_json=page_in.content_json,
                    style_json=page_in.style_json,
                    background_json=page_in.background_json,
                    is_visible=page_in.is_visible,
                )
                db.add(new_page)
                db.flush()
                kept_ids.add(new_page.id)

        for old_id, old_page in existing_map.items():
            if old_id not in kept_ids:
                db.delete(old_page)

    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Design saved.",
    )


def _apply_invitation_updates(db: Session, inv: Invitation, payload: InvitationUpdate) -> Invitation:
    if payload.slug is not None and payload.slug.strip() != inv.slug:
        inv.slug = assert_unique_custom_slug(db, payload.slug, exclude_id=inv.id)

    for field in [
        "title",
        "groom_name",
        "bride_name",
        "groom_parents",
        "bride_parents",
        "couple_intro",
        "wedding_title",
        "custom_message",
        "wedding_date",
        "theme_config_json",
        "design_json",
        "thumbnail_url",
    ]:
        val = getattr(payload, field)
        if val is not None:
            setattr(inv, field, val)

    db.commit()
    return get_invitation_or_404(db, inv.id, None)


@router.put("/{invitation_id}")
def update_invitation(
    invitation_id: int,
    payload: InvitationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    updated = _apply_invitation_updates(db, inv, payload)
    return success_response(
        data=InvitationDetail.model_validate(updated).model_dump(mode="json"),
        message="Invitation saved.",
    )


@router.patch("/{invitation_id}/autosave")
def autosave_invitation(
    invitation_id: int,
    payload: InvitationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    updated = _apply_invitation_updates(db, inv, payload)
    return success_response(
        data={"id": updated.id, "updated_at": updated.updated_at.isoformat()},
        message="Auto-saved",
    )


@router.post("/{invitation_id}/publish")
def publish_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    inv.status = "published"
    if not inv.published_at:
        inv.published_at = datetime.now(timezone.utc)
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Invitation published live!",
    )


@router.post("/{invitation_id}/unpublish")
def unpublish_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    inv.status = "draft"
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Invitation reverted to draft.",
    )


@router.post("/{invitation_id}/archive")
def archive_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    inv.status = "archived"
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Invitation archived and removed from public access.",
    )


@router.post("/{invitation_id}/regenerate-slug")
def regenerate_invitation_slug(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    base = f"{inv.groom_name}-{inv.bride_name}-wedding"
    candidate = generate_unique_slug(db, f"{base}-{secrets.token_hex(2)}", exclude_id=inv.id)
    inv.slug = candidate
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Public invitation URL updated.",
    )


@router.post("/{invitation_id}/duplicate", status_code=status.HTTP_201_CREATED)
def duplicate_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = get_invitation_or_404(db, invitation_id, current_user)
    new_slug = generate_unique_slug(db, f"{source.slug}-copy")
    clone = Invitation(
        user_id=current_user.id,
        template_id=source.template_id,
        title=f"{source.title} (Copy)",
        slug=new_slug,
        status="draft",
        groom_name=source.groom_name,
        bride_name=source.bride_name,
        groom_parents=source.groom_parents,
        bride_parents=source.bride_parents,
        couple_intro=source.couple_intro,
        wedding_title=source.wedding_title,
        custom_message=source.custom_message,
        wedding_date=source.wedding_date,
        theme_config_json=deepcopy(source.theme_config_json),
        design_json=deepcopy(source.design_json),
        thumbnail_url=source.thumbnail_url,
    )
    db.add(clone)
    db.flush()

    for page in source.pages:
        db.add(
            InvitationPage(
                invitation_id=clone.id,
                page_order=page.page_order,
                page_type=page.page_type,
                title=page.title,
                content_json=deepcopy(page.content_json),
                style_json=deepcopy(page.style_json),
                background_json=deepcopy(page.background_json),
                is_visible=page.is_visible,
            )
        )

    for ev in source.events:
        db.add(
            InvitationEvent(
                invitation_id=clone.id,
                event_type=ev.event_type,
                title=ev.title,
                event_date=ev.event_date,
                start_time=ev.start_time,
                end_time=ev.end_time,
                venue_name=ev.venue_name,
                venue_address=ev.venue_address,
                maps_url=ev.maps_url,
                description=ev.description,
                image_url=ev.image_url,
                sort_order=ev.sort_order,
            )
        )

    for ph in source.photos[:4]:
        db.add(
            InvitationPhoto(
                invitation_id=clone.id,
                category=ph.category,
                image_url=ph.image_url,
                cloudinary_public_id=ph.cloudinary_public_id,
                caption=ph.caption,
                sort_order=ph.sort_order,
                width=ph.width,
                height=ph.height,
            )
        )

    db.commit()
    refreshed = get_invitation_or_404(db, clone.id, current_user)
    return success_response(
        data=InvitationDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Invitation duplicated.",
    )


@router.delete("/{invitation_id}")
def delete_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    for photo in inv.photos:
        if photo.cloudinary_public_id:
            delete_cloudinary_asset(photo.cloudinary_public_id)
    db.delete(inv)
    db.commit()
    return success_response(message="Invitation deleted.")


# ---------- Pages ----------
@router.post("/{invitation_id}/pages", status_code=status.HTTP_201_CREATED)
def add_page(
    invitation_id: int,
    payload: InvitationPageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    next_order = max((p.page_order for p in inv.pages), default=0) + 1
    page = InvitationPage(
        invitation_id=inv.id,
        page_order=next_order,
        page_type=payload.page_type,
        title=payload.title,
        content_json=payload.content_json,
        style_json=payload.style_json or {"alignment": "center", "spacing": "comfortable", "show_illustration": True},
        background_json=payload.background_json or {"color": inv.theme_config_json.get("backgroundColor", "#FAF5EE")},
        is_visible=payload.is_visible,
    )
    db.add(page)
    db.commit()
    db.refresh(page)
    return success_response(
        data=InvitationPageSchema.model_validate(page).model_dump(mode="json"),
        message="Page added.",
    )


@router.put("/{invitation_id}/pages/{page_id}")
def update_page(
    invitation_id: int,
    page_id: int,
    payload: InvitationPageUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    page = db.query(InvitationPage).filter(InvitationPage.id == page_id, InvitationPage.invitation_id == inv.id).first()
    if not page:
        raise AppException(status_code=404, message="Page not found.", code="PAGE_NOT_FOUND")

    for field in ["page_order", "page_type", "title", "content_json", "style_json", "background_json", "is_visible"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(page, field, val)
    db.commit()
    db.refresh(page)
    return success_response(
        data=InvitationPageSchema.model_validate(page).model_dump(mode="json"),
        message="Page updated.",
    )


@router.post("/{invitation_id}/pages/{page_id}/duplicate", status_code=status.HTTP_201_CREATED)
def duplicate_page(
    invitation_id: int,
    page_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    page = db.query(InvitationPage).filter(InvitationPage.id == page_id, InvitationPage.invitation_id == inv.id).first()
    if not page:
        raise AppException(status_code=404, message="Page not found.", code="PAGE_NOT_FOUND")

    next_order = max((p.page_order for p in inv.pages), default=0) + 1
    clone = InvitationPage(
        invitation_id=inv.id,
        page_order=next_order,
        page_type=page.page_type,
        title=f"{page.title} (Copy)",
        content_json=deepcopy(page.content_json),
        style_json=deepcopy(page.style_json),
        background_json=deepcopy(page.background_json),
        is_visible=page.is_visible,
    )
    db.add(clone)
    db.commit()
    db.refresh(clone)
    return success_response(
        data=InvitationPageSchema.model_validate(clone).model_dump(mode="json"),
        message="Page duplicated.",
    )


@router.post("/{invitation_id}/pages/reorder")
def reorder_pages(
    invitation_id: int,
    payload: ReorderIdsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    page_map = {p.id: p for p in inv.pages}
    for idx, pid in enumerate(payload.ordered_ids, start=1):
        if pid in page_map:
            page_map[pid].page_order = idx
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=[InvitationPageSchema.model_validate(p).model_dump(mode="json") for p in refreshed.pages],
        message="Pages reordered.",
    )


@router.delete("/{invitation_id}/pages/{page_id}")
def delete_page(
    invitation_id: int,
    page_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    if len(inv.pages) <= 1:
        raise AppException(status_code=400, message="An invitation must retain at least one page.", code="MIN_PAGES")
    page = db.query(InvitationPage).filter(InvitationPage.id == page_id, InvitationPage.invitation_id == inv.id).first()
    if not page:
        raise AppException(status_code=404, message="Page not found.", code="PAGE_NOT_FOUND")
    db.delete(page)
    db.commit()
    return success_response(message="Page deleted.")


# ---------- Events ----------
@router.post("/{invitation_id}/events", status_code=status.HTTP_201_CREATED)
def add_event(
    invitation_id: int,
    payload: InvitationEventWrite,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    next_order = max((e.sort_order for e in inv.events), default=0) + 1
    ev = InvitationEvent(
        invitation_id=inv.id,
        event_type=payload.event_type,
        title=payload.title,
        event_date=payload.event_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        venue_name=payload.venue_name,
        venue_address=payload.venue_address,
        maps_url=payload.maps_url,
        description=payload.description,
        image_url=payload.image_url,
        sort_order=payload.sort_order or next_order,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return success_response(
        data=InvitationEventSchema.model_validate(ev).model_dump(mode="json"),
        message="Event added.",
    )


@router.put("/{invitation_id}/events/{event_id}")
def update_event(
    invitation_id: int,
    event_id: int,
    payload: InvitationEventWrite,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    ev = db.query(InvitationEvent).filter(InvitationEvent.id == event_id, InvitationEvent.invitation_id == inv.id).first()
    if not ev:
        raise AppException(status_code=404, message="Event not found.", code="EVENT_NOT_FOUND")

    for field in [
        "event_type",
        "title",
        "event_date",
        "start_time",
        "end_time",
        "venue_name",
        "venue_address",
        "maps_url",
        "description",
        "image_url",
        "sort_order",
    ]:
        setattr(ev, field, getattr(payload, field))
    db.commit()
    db.refresh(ev)
    return success_response(
        data=InvitationEventSchema.model_validate(ev).model_dump(mode="json"),
        message="Event updated.",
    )


@router.post("/{invitation_id}/events/reorder")
def reorder_events(
    invitation_id: int,
    payload: ReorderIdsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    ev_map = {e.id: e for e in inv.events}
    for idx, eid in enumerate(payload.ordered_ids, start=1):
        if eid in ev_map:
            ev_map[eid].sort_order = idx
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=[InvitationEventSchema.model_validate(e).model_dump(mode="json") for e in refreshed.events],
        message="Events reordered.",
    )


@router.delete("/{invitation_id}/events/{event_id}")
def delete_event(
    invitation_id: int,
    event_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    ev = db.query(InvitationEvent).filter(InvitationEvent.id == event_id, InvitationEvent.invitation_id == inv.id).first()
    if not ev:
        raise AppException(status_code=404, message="Event not found.", code="EVENT_NOT_FOUND")
    db.delete(ev)
    db.commit()
    return success_response(message="Event deleted.")


# ---------- Photos (Max 4 Gallery Slots) ----------
MAX_GALLERY_PHOTOS = 4


@router.post("/{invitation_id}/photos", status_code=status.HTTP_201_CREATED)
def add_photo(
    invitation_id: int,
    payload: InvitationPhotoCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    if len(inv.photos) >= MAX_GALLERY_PHOTOS:
        raise AppException(
            status_code=400,
            message=f"Maximum {MAX_GALLERY_PHOTOS} gallery photos are allowed. Replace or remove an existing photo first.",
            code="GALLERY_LIMIT_REACHED",
        )
    next_order = payload.sort_order or (max((p.sort_order for p in inv.photos), default=0) + 1)
    photo = InvitationPhoto(
        invitation_id=inv.id,
        category=payload.category,
        image_url=payload.image_url,
        cloudinary_public_id=payload.cloudinary_public_id,
        caption=payload.caption,
        sort_order=next_order,
        width=payload.width,
        height=payload.height,
    )
    db.add(photo)
    db.commit()
    db.refresh(photo)
    return success_response(
        data=InvitationPhotoSchema.model_validate(photo).model_dump(mode="json"),
        message="Photo added to gallery.",
    )


@router.put("/{invitation_id}/photos/{photo_id}")
def update_photo(
    invitation_id: int,
    photo_id: int,
    payload: InvitationPhotoUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    photo = db.query(InvitationPhoto).filter(InvitationPhoto.id == photo_id, InvitationPhoto.invitation_id == inv.id).first()
    if not photo:
        raise AppException(status_code=404, message="Photo not found.", code="PHOTO_NOT_FOUND")

    old_public_id = photo.cloudinary_public_id
    if payload.image_url is not None and payload.image_url != photo.image_url:
        photo.image_url = payload.image_url
        if old_public_id and old_public_id != payload.cloudinary_public_id:
            delete_cloudinary_asset(old_public_id)

    for field in ["category", "cloudinary_public_id", "caption", "sort_order", "width", "height"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(photo, field, val)

    db.commit()
    db.refresh(photo)
    return success_response(
        data=InvitationPhotoSchema.model_validate(photo).model_dump(mode="json"),
        message="Gallery photo updated.",
    )


@router.post("/{invitation_id}/photos/reorder")
def reorder_photos(
    invitation_id: int,
    payload: ReorderIdsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    photo_map = {p.id: p for p in inv.photos}
    for idx, pid in enumerate(payload.ordered_ids, start=1):
        if pid in photo_map:
            photo_map[pid].sort_order = idx
    db.commit()
    refreshed = get_invitation_or_404(db, inv.id, current_user)
    return success_response(
        data=[InvitationPhotoSchema.model_validate(p).model_dump(mode="json") for p in refreshed.photos],
        message="Gallery reordered.",
    )


@router.delete("/{invitation_id}/photos/{photo_id}")
def delete_photo(
    invitation_id: int,
    photo_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    photo = db.query(InvitationPhoto).filter(InvitationPhoto.id == photo_id, InvitationPhoto.invitation_id == inv.id).first()
    if not photo:
        raise AppException(status_code=404, message="Photo not found.", code="PHOTO_NOT_FOUND")
    if photo.cloudinary_public_id:
        delete_cloudinary_asset(photo.cloudinary_public_id)
    db.delete(photo)
    db.flush()

    remaining = (
        db.query(InvitationPhoto)
        .filter(InvitationPhoto.invitation_id == inv.id, InvitationPhoto.id != photo_id)
        .order_by(InvitationPhoto.sort_order.asc(), InvitationPhoto.id.asc())
        .all()
    )
    for idx, item in enumerate(remaining, start=1):
        item.sort_order = idx

    db.commit()
    return success_response(
        data=[InvitationPhotoSchema.model_validate(p).model_dump(mode="json") for p in remaining],
        message="Photo removed.",
    )


# ---------- Owner RSVP, Messages & Analytics ----------
@router.get("/{invitation_id}/rsvps")
def list_invitation_rsvps(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    return success_response(
        data=[RsvpSchema.model_validate(r).model_dump(mode="json") for r in inv.rsvp_responses]
    )


@router.get("/{invitation_id}/messages")
def list_invitation_messages(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    return success_response(
        data=[GuestMessageSchema.model_validate(m).model_dump(mode="json") for m in inv.guest_messages]
    )


@router.patch("/{invitation_id}/messages/{message_id}")
def moderate_invitation_message(
    invitation_id: int,
    message_id: int,
    payload: GuestMessageModeration,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    msg = db.query(GuestMessage).filter(GuestMessage.id == message_id, GuestMessage.invitation_id == inv.id).first()
    if not msg:
        raise AppException(status_code=404, message="Message not found.", code="MESSAGE_NOT_FOUND")
    msg.status = payload.status
    if payload.is_flagged is not None:
        msg.is_flagged = payload.is_flagged
    db.commit()
    db.refresh(msg)
    return success_response(
        data=GuestMessageSchema.model_validate(msg).model_dump(mode="json"),
        message="Message status updated.",
    )


@router.delete("/{invitation_id}/messages/{message_id}")
def delete_invitation_message(
    invitation_id: int,
    message_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    msg = db.query(GuestMessage).filter(GuestMessage.id == message_id, GuestMessage.invitation_id == inv.id).first()
    if not msg:
        raise AppException(status_code=404, message="Message not found.", code="MESSAGE_NOT_FOUND")
    db.delete(msg)
    db.commit()
    return success_response(message="Message deleted.")


@router.get("/{invitation_id}/analytics")
def invitation_analytics(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = get_invitation_or_404(db, invitation_id, current_user)
    rsvps = inv.rsvp_responses
    accepted = [r for r in rsvps if r.attendance_status == "accepts"]
    declined = [r for r in rsvps if r.attendance_status == "declines"]
    maybe = [r for r in rsvps if r.attendance_status == "maybe"]

    visits = db.query(InvitationVisit).filter(InvitationVisit.invitation_id == inv.id).all()
    unique_visitors = len({v.visitor_token for v in visits if v.visitor_token})
    cutoff_7d = datetime.now(timezone.utc) - timedelta(days=7)
    recent_visits_7d = 0
    device_breakdown = {"mobile": 0, "tablet": 0, "desktop": 0}
    referrer_counts: dict[str, int] = {}

    for v in visits:
        visited_at = v.visited_at
        if visited_at and visited_at.tzinfo is None:
            visited_at = visited_at.replace(tzinfo=timezone.utc)
        if visited_at and visited_at >= cutoff_7d:
            recent_visits_7d += 1
        cat = v.device_category if v.device_category in device_breakdown else "desktop"
        device_breakdown[cat] += 1
        ref_key = v.referrer or "Direct"
        referrer_counts[ref_key] = referrer_counts.get(ref_key, 0) + 1

    top_referrers = [
        {"referrer": k, "count": count}
        for k, count in sorted(referrer_counts.items(), key=lambda kv: kv[1], reverse=True)[:5]
    ]

    return success_response(
        data={
            "invitation_id": inv.id,
            "views_count": inv.views_count,
            "unique_visitors": max(unique_visitors, 1 if inv.views_count > 0 and unique_visitors == 0 else unique_visitors),
            "recent_visits_7d": recent_visits_7d,
            "device_breakdown": device_breakdown,
            "top_referrers": top_referrers,
            "total_rsvps": len(rsvps),
            "accepted_responses": len(accepted),
            "accepted_guests": sum(r.num_attendees for r in accepted),
            "declined_responses": len(declined),
            "maybe_responses": len(maybe),
            "total_messages": len(inv.guest_messages),
        }
    )
