from copy import deepcopy
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Body, Depends, File, Form, Query, Request, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_admin
from app.core.responses import AppException, paginated_response, success_response
from app.db.session import get_db
from app.models.models import (
    AdminActivityLog,
    DesignAsset,
    FaqItem,
    GuestMessage,
    Invitation,
    InvitationVisit,
    RsvpResponse,
    Template,
    TemplateCategory,
    TemplatePage,
    Testimonial,
    User,
    WebsiteContent,
    WebsiteSetting,
)
from app.schemas.schemas import (
    AdminActivityLogSchema,
    AdminAssetUpdate,
    AdminUserStatusUpdate,
    DesignAssetCreate,
    DesignAssetSchema,
    FaqItemSchema,
    FaqItemWrite,
    GuestMessageModeration,
    TemplateCategorySchema,
    TemplateCategoryWrite,
    TemplateDetail,
    TemplateWrite,
    TestimonialSchema,
    TestimonialWrite,
    WebsiteContentSchema,
    WebsiteContentWrite,
    WebsiteSettingUpdate,
)
from app.services.audit_service import log_admin_action
from app.services.cloudinary_service import delete_cloudinary_asset, validate_and_upload_image
from app.services.ocr_service import detect_and_extract_image_text
from app.services.pdf_import_service import (
    DEFAULT_PAGE_TITLES,
    DEFAULT_PAGE_TYPES,
    compute_canvas_dimensions,
    parse_and_import_pdf_template,
)
from app.services.invitation_service import slugify

router = APIRouter(prefix="/admin", tags=["Admin Panel"])


class AdminUserUpdate(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = None


class TemplatePublishPayload(BaseModel):
    is_published: bool = True


# ---------- Dashboard & Analytics ----------
@router.get("/dashboard")
def admin_dashboard(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    total_invitations = db.query(Invitation).count()
    published_invitations = db.query(Invitation).filter(Invitation.status == "published").count()
    draft_invitations = db.query(Invitation).filter(Invitation.status == "draft").count()
    total_visitors = db.query(func.coalesce(func.sum(Invitation.views_count), 0)).scalar() or 0
    total_templates = db.query(Template).count()
    total_rsvps = db.query(RsvpResponse).count()
    accepted_rsvps = db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "accepts").count()
    declined_rsvps = db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "declines").count()
    maybe_rsvps = db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "maybe").count()
    total_messages = db.query(GuestMessage).count()

    recent_users = db.query(User).order_by(User.created_at.desc()).limit(6).all()
    recent_invitations = (
        db.query(Invitation)
        .options(joinedload(Invitation.owner))
        .order_by(Invitation.created_at.desc())
        .limit(6)
        .all()
    )
    top_templates = db.query(Template).order_by(Template.usage_count.desc()).limit(5).all()
    recent_logs = (
        db.query(AdminActivityLog)
        .options(joinedload(AdminActivityLog.admin))
        .order_by(AdminActivityLog.created_at.desc())
        .limit(8)
        .all()
    )

    return success_response(
        data={
            "stats": {
                "total_users": total_users,
                "total_invitations": total_invitations,
                "published_invitations": published_invitations,
                "draft_invitations": draft_invitations,
                "total_visitors": int(total_visitors),
                "total_templates": total_templates,
                "total_rsvps": total_rsvps,
                "accepted_rsvps": accepted_rsvps,
                "declined_rsvps": declined_rsvps,
                "maybe_rsvps": maybe_rsvps,
                "total_messages": total_messages,
            },
            "recent_users": [
                {
                    "id": u.id,
                    "full_name": u.full_name,
                    "email": u.email,
                    "role": u.role,
                    "is_active": u.is_active,
                    "created_at": u.created_at.isoformat(),
                }
                for u in recent_users
            ],
            "recent_invitations": [
                {
                    "id": inv.id,
                    "title": inv.title,
                    "slug": inv.slug,
                    "status": inv.status,
                    "views_count": inv.views_count,
                    "owner_name": inv.owner.full_name if inv.owner else "",
                    "created_at": inv.created_at.isoformat(),
                }
                for inv in recent_invitations
            ],
            "top_templates": [
                {"id": t.id, "name": t.name, "usage_count": t.usage_count}
                for t in top_templates
            ],
            "recent_logs": [
                {
                    "id": log.id,
                    "action": log.action,
                    "target_type": log.target_type,
                    "target_label": log.target_label,
                    "admin_email": log.admin.email if log.admin else "system",
                    "created_at": log.created_at.isoformat(),
                }
                for log in recent_logs
            ],
        }
    )


@router.get("/analytics")
def admin_analytics(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    categories = db.query(TemplateCategory).order_by(TemplateCategory.sort_order.asc()).all()
    cat_stats = []
    for c in categories:
        tpl_count = db.query(Template).filter(Template.category_id == c.id).count()
        usage_sum = (
            db.query(func.coalesce(func.sum(Template.usage_count), 0))
            .filter(Template.category_id == c.id)
            .scalar()
            or 0
        )
        cat_stats.append({"category": c.name, "templates": tpl_count, "usage": int(usage_sum)})

    rsvp_breakdown = [
        {"status": "Accepted", "count": db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "accepts").count()},
        {"status": "Maybe", "count": db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "maybe").count()},
        {"status": "Declined", "count": db.query(RsvpResponse).filter(RsvpResponse.attendance_status == "declines").count()},
    ]

    users_all = db.query(User.created_at).order_by(User.created_at.asc()).all()
    user_reg_map: Dict[str, int] = {}
    for (created_at,) in users_all:
        if created_at:
            day = created_at.date().isoformat()
            user_reg_map[day] = user_reg_map.get(day, 0) + 1

    invs_all = db.query(Invitation.created_at).order_by(Invitation.created_at.asc()).all()
    inv_create_map: Dict[str, int] = {}
    for (created_at,) in invs_all:
        if created_at:
            day = created_at.date().isoformat()
            inv_create_map[day] = inv_create_map.get(day, 0) + 1

    visits_all = db.query(InvitationVisit.visited_at).order_by(InvitationVisit.visited_at.asc()).all()
    visits_map: Dict[str, int] = {}
    for (visited_at,) in visits_all:
        if visited_at:
            day = visited_at.date().isoformat()
            visits_map[day] = visits_map.get(day, 0) + 1

    return success_response(
        data={
            "category_usage": cat_stats,
            "rsvp_breakdown": rsvp_breakdown,
            "user_registrations_over_time": [
                {"date": k, "count": v} for k, v in sorted(user_reg_map.items(), key=lambda kv: kv[0])
            ],
            "invitations_over_time": [
                {"date": k, "count": v} for k, v in sorted(inv_create_map.items(), key=lambda kv: kv[0])
            ],
            "platform_activity": [
                {"date": k, "count": v} for k, v in sorted(visits_map.items(), key=lambda kv: kv[0])
            ],
        }
    )


# ---------- Users Management ----------
@router.get("/users")
def admin_list_users(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    role_filter: Optional[str] = Query(None, alias="role"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(User.full_name.ilike(term) | User.email.ilike(term))
    if status_filter == "active":
        query = query.filter(User.is_active == True)  # noqa: E712
    elif status_filter == "suspended":
        query = query.filter(User.is_active == False)  # noqa: E712
    if role_filter in ("user", "admin"):
        query = query.filter(User.role == role_filter)

    query = query.order_by(User.created_at.desc())
    total = query.count()
    users = query.offset((page - 1) * page_size).limit(page_size).all()

    user_ids = [u.id for u in users]
    inv_counts: Dict[int, int] = {}
    if user_ids:
        counts_rows = (
            db.query(Invitation.user_id, func.count(Invitation.id))
            .filter(Invitation.user_id.in_(user_ids))
            .group_by(Invitation.user_id)
            .all()
        )
        inv_counts = {uid: int(cnt) for uid, cnt in counts_rows}

    items = [
        {
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "google_connected": bool(u.google_id),
            "invitations_count": inv_counts.get(u.id, 0),
            "created_at": u.created_at.isoformat(),
        }
        for u in users
    ]

    return paginated_response(items=items, total=total, page=page, page_size=page_size)


@router.get("/users/{user_id}")
def admin_get_user_detail(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).options(joinedload(User.profile)).filter(User.id == user_id).first()
    if not user:
        raise AppException(status_code=404, message="User not found.", code="USER_NOT_FOUND")
    invs = (
        db.query(Invitation)
        .options(joinedload(Invitation.template))
        .filter(Invitation.user_id == user_id)
        .order_by(Invitation.created_at.desc())
        .all()
    )
    return success_response(
        data={
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            "google_connected": bool(user.google_id),
            "created_at": user.created_at.isoformat(),
            "profile": {
                "phone": user.profile.phone if user.profile else None,
                "location": user.profile.location if user.profile else None,
                "partner_name": user.profile.partner_name if user.profile else None,
            },
            "invitations": [
                {
                    "id": inv.id,
                    "title": inv.title,
                    "slug": inv.slug,
                    "status": inv.status,
                    "views_count": inv.views_count,
                    "template_name": inv.template.name if inv.template else "Custom",
                    "created_at": inv.created_at.isoformat(),
                }
                for inv in invs
            ],
        }
    )


@router.put("/users/{user_id}/status")
def admin_update_user_status(
    user_id: int,
    payload: AdminUserStatusUpdate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppException(status_code=404, message="User not found.", code="USER_NOT_FOUND")
    if user.role == "admin":
        raise AppException(
            status_code=400,
            message="Administrator accounts are protected from suspension or deactivation.",
            code="ADMIN_PROTECTED",
        )
    user.is_active = payload.is_active
    log_admin_action(
        db,
        admin_id=admin.id,
        action="user_activated" if payload.is_active else "user_suspended",
        target_type="user",
        target_id=user.id,
        target_label=user.email,
        metadata={"is_active": payload.is_active},
        request=request,
    )
    db.commit()
    return success_response(
        data={"id": user.id, "is_active": user.is_active},
        message="User activated." if payload.is_active else "User suspended.",
    )


@router.put("/users/{user_id}")
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppException(status_code=404, message="User not found.", code="USER_NOT_FOUND")

    if user.role == "admin" and (payload.is_active is False or (payload.role and payload.role != "admin")):
        raise AppException(
            status_code=400,
            message="Protected administrator privileges and active status cannot be revoked here.",
            code="ADMIN_PROTECTED",
        )

    if payload.is_active is not None:
        if user.id == admin.id and not payload.is_active:
            raise AppException(status_code=400, message="You cannot deactivate your own admin account.", code="SELF_LOCKOUT")
        user.is_active = payload.is_active

    if payload.role is not None and payload.role in ("user", "admin"):
        user.role = payload.role

    log_admin_action(
        db,
        admin_id=admin.id,
        action="user_updated",
        target_type="user",
        target_id=user.id,
        target_label=user.email,
        metadata={"is_active": user.is_active, "role": user.role},
        request=request,
    )
    db.commit()
    return success_response(message="User updated.")


@router.delete("/users/{user_id}")
def admin_delete_user(
    user_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppException(status_code=404, message="User not found.", code="USER_NOT_FOUND")
    if user.role == "admin" or user.id == admin.id:
        raise AppException(
            status_code=400,
            message="Administrator accounts cannot be deleted.",
            code="ADMIN_PROTECTED",
        )
    target_email = user.email
    db.delete(user)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="user_deleted",
        target_type="user",
        target_id=user_id,
        target_label=target_email,
        request=request,
    )
    db.commit()
    return success_response(message="User account deleted.")


@router.get("/users/{user_id}/invitations")
def admin_get_user_invitations(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise AppException(status_code=404, message="User not found.", code="USER_NOT_FOUND")
    invs = (
        db.query(Invitation)
        .options(joinedload(Invitation.template))
        .filter(Invitation.user_id == user_id)
        .order_by(Invitation.created_at.desc())
        .all()
    )
    return success_response(
        data={
            "user": {"id": user.id, "full_name": user.full_name, "email": user.email},
            "invitations": [
                {
                    "id": inv.id,
                    "title": inv.title,
                    "slug": inv.slug,
                    "status": inv.status,
                    "views_count": inv.views_count,
                    "template_name": inv.template.name if inv.template else "Custom",
                    "created_at": inv.created_at.isoformat(),
                }
                for inv in invs
            ],
        }
    )


# ---------- Categories Management ----------
@router.get("/categories")
def admin_list_categories(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    cats = db.query(TemplateCategory).order_by(TemplateCategory.sort_order.asc()).all()
    counts_rows = (
        db.query(Template.category_id, func.count(Template.id))
        .group_by(Template.category_id)
        .all()
    )
    tpl_counts = {cid: int(cnt) for cid, cnt in counts_rows}
    items = []
    for c in cats:
        d = TemplateCategorySchema.model_validate(c).model_dump(mode="json")
        d["templates_count"] = tpl_counts.get(c.id, 0)
        items.append(d)
    return success_response(data=items)


@router.post("/categories", status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: TemplateCategoryWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = slugify(payload.slug or payload.name)
    if db.query(TemplateCategory).filter(TemplateCategory.slug == slug).first():
        raise AppException(status_code=409, message="Category slug already exists.", code="DUPLICATE_SLUG")
    cat = TemplateCategory(
        name=payload.name.strip(),
        slug=slug,
        description=payload.description,
        icon=payload.icon,
        sort_order=payload.sort_order,
        is_active=payload.is_active,
    )
    db.add(cat)
    db.flush()
    log_admin_action(
        db,
        admin_id=admin.id,
        action="category_created",
        target_type="category",
        target_id=cat.id,
        target_label=cat.name,
        request=request,
    )
    db.commit()
    db.refresh(cat)
    return success_response(
        data=TemplateCategorySchema.model_validate(cat).model_dump(mode="json"),
        message="Category created.",
    )


@router.put("/categories/{category_id}")
def admin_update_category(
    category_id: int,
    payload: TemplateCategoryWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.query(TemplateCategory).filter(TemplateCategory.id == category_id).first()
    if not cat:
        raise AppException(status_code=404, message="Category not found.", code="CATEGORY_NOT_FOUND")
    cat.name = payload.name.strip()
    if payload.slug:
        cat.slug = slugify(payload.slug)
    cat.description = payload.description
    cat.icon = payload.icon
    cat.sort_order = payload.sort_order
    cat.is_active = payload.is_active
    log_admin_action(
        db,
        admin_id=admin.id,
        action="category_updated",
        target_type="category",
        target_id=cat.id,
        target_label=cat.name,
        request=request,
    )
    db.commit()
    db.refresh(cat)
    return success_response(
        data=TemplateCategorySchema.model_validate(cat).model_dump(mode="json"),
        message="Category updated.",
    )


@router.delete("/categories/{category_id}")
def admin_delete_category(
    category_id: int,
    reassign_to: Optional[int] = Query(None),
    request: Request = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.query(TemplateCategory).filter(TemplateCategory.id == category_id).first()
    if not cat:
        raise AppException(status_code=404, message="Category not found.", code="CATEGORY_NOT_FOUND")
    tpl_count = db.query(Template).filter(Template.category_id == category_id).count()
    if tpl_count > 0:
        if reassign_to is None or reassign_to == category_id:
            raise AppException(
                status_code=400,
                message="Cannot delete a category that still has templates unless reassigned.",
                code="CATEGORY_IN_USE",
            )
        target_cat = db.query(TemplateCategory).filter(TemplateCategory.id == reassign_to).first()
        if not target_cat:
            raise AppException(status_code=404, message="Target category for reassignment not found.", code="CATEGORY_NOT_FOUND")
        db.query(Template).filter(Template.category_id == category_id).update(
            {"category_id": target_cat.id}, synchronize_session=False
        )
    cat_name = cat.name
    db.delete(cat)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="category_deleted",
        target_type="category",
        target_id=category_id,
        target_label=cat_name,
        metadata={"reassigned_to": reassign_to},
        request=request,
    )
    db.commit()
    return success_response(message="Category deleted.")


# ---------- Templates Management ----------
@router.get("/templates")
def admin_list_templates(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    templates = (
        db.query(Template)
        .options(joinedload(Template.category), joinedload(Template.pages))
        .order_by(Template.created_at.desc())
        .all()
    )
    return success_response(data=[TemplateDetail.model_validate(t).model_dump(mode="json") for t in templates])


@router.post("/templates", status_code=status.HTTP_201_CREATED)
def admin_create_template(
    payload: TemplateWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = slugify(payload.slug or payload.name)
    if db.query(Template).filter(Template.slug == slug).first():
        slug = f"{slug}-{int(datetime.now(timezone.utc).timestamp())}"

    tpl = Template(
        category_id=payload.category_id,
        name=payload.name.strip(),
        slug=slug,
        description=payload.description.strip(),
        thumbnail_url=payload.thumbnail_url,
        source_type=(payload.source_type or "scratch")[:30],
        source_file_url=payload.source_file_url,
        preview_images_json=payload.preview_images_json or [],
        preview_config_json=payload.preview_config_json,
        style_metadata_json=payload.style_metadata_json,
        is_published=payload.is_published,
        is_featured=payload.is_featured,
        created_by=admin.id,
    )
    db.add(tpl)
    db.flush()

    pages = payload.pages or [
        {"page_order": 1, "page_type": "cover", "title": "Wedding Cover", "layout_json": {}, "style_json": {"width": 420, "height": 620, "orientation": "portrait"}, "background_json": {}},
        {"page_order": 2, "page_type": "message", "title": "Invitation Message", "layout_json": {}, "style_json": {"width": 420, "height": 620, "orientation": "portrait"}, "background_json": {}},
        {"page_order": 3, "page_type": "events", "title": "Event Schedule", "layout_json": {}, "style_json": {"width": 420, "height": 620, "orientation": "portrait"}, "background_json": {}},
        {"page_order": 4, "page_type": "story", "title": "Couple Story", "layout_json": {}, "style_json": {"width": 420, "height": 620, "orientation": "portrait"}, "background_json": {}},
        {"page_order": 5, "page_type": "gallery_rsvp", "title": "Gallery and RSVP", "layout_json": {}, "style_json": {"width": 420, "height": 620, "orientation": "portrait"}, "background_json": {}},
    ]
    for idx, p in enumerate(pages, start=1):
        p_dict = p.model_dump() if hasattr(p, "model_dump") else p
        db.add(
            TemplatePage(
                template_id=tpl.id,
                page_order=p_dict.get("page_order") or idx,
                page_type=p_dict.get("page_type", "cover"),
                title=p_dict.get("title", f"Page {idx}"),
                layout_json=p_dict.get("layout_json", {}),
                style_json=p_dict.get("style_json", {}),
                background_json=p_dict.get("background_json", {}),
            )
        )

    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_created",
        target_type="template",
        target_id=tpl.id,
        target_label=tpl.name,
        request=request,
    )
    db.commit()
    refreshed = (
        db.query(Template)
        .options(joinedload(Template.category), joinedload(Template.pages))
        .filter(Template.id == tpl.id)
        .first()
    )
    return success_response(
        data=TemplateDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Template created.",
    )


@router.put("/templates/{template_id}")
def admin_update_template(
    template_id: int,
    payload: TemplateWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")

    tpl.category_id = payload.category_id
    tpl.name = payload.name.strip()
    if payload.slug:
        tpl.slug = slugify(payload.slug)
    tpl.description = payload.description.strip()
    tpl.thumbnail_url = payload.thumbnail_url
    if payload.source_type:
        tpl.source_type = payload.source_type[:30]
    if payload.source_file_url is not None:
        tpl.source_file_url = payload.source_file_url
    if payload.preview_images_json is not None:
        tpl.preview_images_json = payload.preview_images_json
    tpl.preview_config_json = payload.preview_config_json
    tpl.style_metadata_json = payload.style_metadata_json
    tpl.is_published = payload.is_published
    tpl.is_featured = payload.is_featured
    tpl.is_archived = payload.is_archived
    tpl.version = (tpl.version or 1) + 1

    if payload.pages is not None:
        db.query(TemplatePage).filter(TemplatePage.template_id == tpl.id).delete()
        for idx, p in enumerate(payload.pages, start=1):
            db.add(
                TemplatePage(
                    template_id=tpl.id,
                    page_order=p.page_order or idx,
                    page_type=p.page_type,
                    title=p.title,
                    layout_json=p.layout_json,
                    style_json=p.style_json,
                    background_json=p.background_json,
                )
            )

    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_updated",
        target_type="template",
        target_id=tpl.id,
        target_label=tpl.name,
        metadata={"version": tpl.version},
        request=request,
    )
    db.commit()
    refreshed = (
        db.query(Template)
        .options(joinedload(Template.category), joinedload(Template.pages))
        .filter(Template.id == tpl.id)
        .first()
    )
    return success_response(
        data=TemplateDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Template updated.",
    )


@router.post("/templates/{template_id}/publish")
def admin_publish_template(
    template_id: int,
    payload: Optional[TemplatePublishPayload] = None,
    request: Request = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")
    publish_state = payload.is_published if payload is not None else True
    tpl.is_published = publish_state
    if publish_state:
        tpl.is_archived = False
    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_published" if publish_state else "template_unpublished",
        target_type="template",
        target_id=tpl.id,
        target_label=tpl.name,
        request=request,
    )
    db.commit()
    return success_response(
        data={"id": tpl.id, "is_published": tpl.is_published},
        message="Template published." if tpl.is_published else "Template unpublished.",
    )


@router.post("/templates/{template_id}/duplicate", status_code=status.HTTP_201_CREATED)
def admin_duplicate_template(
    template_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    source = (
        db.query(Template)
        .options(joinedload(Template.pages))
        .filter(Template.id == template_id)
        .first()
    )
    if not source:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")

    clone = Template(
        category_id=source.category_id,
        name=f"{source.name} (Copy)",
        slug=f"{source.slug}-copy-{int(datetime.now(timezone.utc).timestamp())}",
        description=source.description,
        thumbnail_url=source.thumbnail_url,
        source_type=source.source_type,
        source_file_url=source.source_file_url,
        preview_images_json=deepcopy(source.preview_images_json),
        preview_config_json=deepcopy(source.preview_config_json),
        style_metadata_json=deepcopy(source.style_metadata_json),
        is_published=False,
        is_featured=False,
        is_archived=False,
        version=1,
        created_by=admin.id,
    )
    db.add(clone)
    db.flush()
    for p in source.pages:
        db.add(
            TemplatePage(
                template_id=clone.id,
                page_order=p.page_order,
                page_type=p.page_type,
                title=p.title,
                layout_json=deepcopy(p.layout_json),
                style_json=deepcopy(p.style_json),
                background_json=deepcopy(p.background_json),
            )
        )
    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_duplicated",
        target_type="template",
        target_id=clone.id,
        target_label=clone.name,
        metadata={"source_id": source.id},
        request=request,
    )
    db.commit()
    refreshed = (
        db.query(Template)
        .options(joinedload(Template.category), joinedload(Template.pages))
        .filter(Template.id == clone.id)
        .first()
    )
    return success_response(
        data=TemplateDetail.model_validate(refreshed).model_dump(mode="json"),
        message="Template duplicated.",
    )


@router.post("/templates/import-pdf")
async def admin_import_pdf_template(
    request: Request,
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    imported = await parse_and_import_pdf_template(file)
    for pg in imported["pages"]:
        db.add(
            DesignAsset(
                user_id=admin.id,
                asset_type="background",
                category="Template Imports",
                name=f"{file.filename or 'template'} - Page {pg['page_number']}",
                url=pg["image_url"],
                cloudinary_public_id=pg.get("cloudinary_public_id"),
                tags_json=["pdf-import", pg["orientation"]],
                is_system=False,
                is_active=True,
                width=pg.get("rendered_width_px"),
                height=pg.get("rendered_height_px"),
            )
        )
    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_pdf_imported",
        target_type="template",
        target_label=file.filename or "uploaded.pdf",
        metadata={"total_pages": imported["total_pages"], "imported_count": imported["imported_count"]},
        request=request,
    )
    db.commit()
    return success_response(
        data=imported,
        message=f"Rendered {imported['imported_count']} PDF page(s) ready to configure.",
    )


@router.post("/templates/import-images")
async def admin_import_image_templates(
    request: Request,
    files: List[UploadFile] = File(...),
    auto_extract_text: bool = Form(True),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if not files:
        raise AppException(status_code=400, message="Select at least one image file.", code="NO_FILES")

    imported_pages: List[Dict[str, Any]] = []
    for idx, f in enumerate(files[:20]):
        uploaded = await validate_and_upload_image(f, folder="wedly/templates/imports")
        dims = compute_canvas_dimensions(uploaded.get("width") or 420, uploaded.get("height") or 620)
        default_type = DEFAULT_PAGE_TYPES[idx] if idx < len(DEFAULT_PAGE_TYPES) else "custom"
        default_title = DEFAULT_PAGE_TITLES[idx] if idx < len(DEFAULT_PAGE_TITLES) else f"Page {idx + 1}"

        final_url = uploaded["image_url"]
        extracted_elements: List[Dict[str, Any]] = []
        if auto_extract_text:
            try:
                ocr_res = detect_and_extract_image_text(
                    image_url=uploaded["image_url"],
                    canvas_width=dims["width"],
                    canvas_height=dims["height"],
                    fit="contain",
                    folder="wedly/templates/imports",
                    erase_detected_text=True,
                )
                if ocr_res.get("detected_count", 0) > 0:
                    final_url = ocr_res["image_url"]
                    extracted_elements = ocr_res["elements"]
            except Exception:
                extracted_elements = []

        db.add(
            DesignAsset(
                user_id=admin.id,
                asset_type="background",
                category="Template Imports",
                name=f.filename or f"Template Image {idx + 1}",
                url=final_url,
                cloudinary_public_id=uploaded.get("cloudinary_public_id"),
                tags_json=["image-import", dims["orientation"]],
                is_system=False,
                is_active=True,
                width=uploaded.get("width"),
                height=uploaded.get("height"),
            )
        )
        imported_pages.append(
            {
                "page_number": idx + 1,
                "title": default_title,
                "page_type": default_type,
                "width": dims["width"],
                "height": dims["height"],
                "orientation": dims["orientation"],
                "original_width": uploaded.get("width"),
                "original_height": uploaded.get("height"),
                "image_url": final_url,
                "cloudinary_public_id": uploaded.get("cloudinary_public_id"),
                "elements": extracted_elements,
                "detected_count": len(extracted_elements),
            }
        )

    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_images_imported",
        target_type="template",
        target_label=f"{len(imported_pages)} image(s)",
        metadata={"count": len(imported_pages)},
        request=request,
    )
    db.commit()
    return success_response(
        data={"pages": imported_pages, "imported_count": len(imported_pages)},
        message=f"Uploaded {len(imported_pages)} image page(s) ready for Studio Builder.",
    )


@router.post("/templates/{template_id}/archive")
def admin_archive_template(
    template_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")
    tpl.is_archived = not tpl.is_archived
    if tpl.is_archived:
        tpl.is_published = False
    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_archived" if tpl.is_archived else "template_restored",
        target_type="template",
        target_id=tpl.id,
        target_label=tpl.name,
        request=request,
    )
    db.commit()
    return success_response(
        data={"id": tpl.id, "is_archived": tpl.is_archived},
        message="Template archived." if tpl.is_archived else "Template restored from archive.",
    )


@router.delete("/templates/{template_id}")
def admin_delete_template(
    template_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(Template).filter(Template.id == template_id).first()
    if not tpl:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")
    tpl_name = tpl.name
    db.delete(tpl)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="template_deleted",
        target_type="template",
        target_id=template_id,
        target_label=tpl_name,
        request=request,
    )
    db.commit()
    return success_response(message="Template deleted.")


# ---------- Central Asset & Illustration Library ----------
@router.get("/assets")
def admin_list_assets(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    asset_type: Optional[str] = Query(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(DesignAsset)
    if category and category != "all":
        query = query.filter(DesignAsset.category == category)
    if asset_type and asset_type != "all":
        query = query.filter(DesignAsset.asset_type == asset_type)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(DesignAsset.name.ilike(term), DesignAsset.category.ilike(term)))

    assets = query.order_by(DesignAsset.is_system.desc(), DesignAsset.created_at.desc()).all()
    return success_response(data=[DesignAssetSchema.model_validate(a).model_dump(mode="json") for a in assets])


@router.post("/assets", status_code=status.HTTP_201_CREATED)
def admin_create_asset(
    payload: DesignAssetCreate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    asset = DesignAsset(
        user_id=admin.id,
        asset_type=payload.asset_type,
        category=payload.category,
        name=payload.name,
        url=payload.url,
        svg_key=payload.svg_key,
        tags_json=payload.tags_json,
        is_system=True,
        is_active=True,
    )
    db.add(asset)
    db.flush()
    log_admin_action(
        db,
        admin_id=admin.id,
        action="asset_created",
        target_type="asset",
        target_id=asset.id,
        target_label=asset.name,
        request=request,
    )
    db.commit()
    db.refresh(asset)
    return success_response(
        data=DesignAssetSchema.model_validate(asset).model_dump(mode="json"),
        message="System element added to library.",
    )


@router.put("/assets/{asset_id}")
def admin_update_asset(
    asset_id: int,
    payload: AdminAssetUpdate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    asset = db.query(DesignAsset).filter(DesignAsset.id == asset_id).first()
    if not asset:
        raise AppException(status_code=404, message="Asset not found.", code="ASSET_NOT_FOUND")
    for field in ["asset_type", "category", "name", "url", "svg_key", "tags_json", "is_active"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(asset, field, val)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="asset_updated",
        target_type="asset",
        target_id=asset.id,
        target_label=asset.name,
        request=request,
    )
    db.commit()
    db.refresh(asset)
    return success_response(
        data=DesignAssetSchema.model_validate(asset).model_dump(mode="json"),
        message="Asset updated.",
    )


@router.delete("/assets/{asset_id}")
def admin_delete_asset(
    asset_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    asset = db.query(DesignAsset).filter(DesignAsset.id == asset_id).first()
    if not asset:
        raise AppException(status_code=404, message="Asset not found.", code="ASSET_NOT_FOUND")
    if asset.cloudinary_public_id:
        delete_cloudinary_asset(asset.cloudinary_public_id)
    name = asset.name
    db.delete(asset)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="asset_deleted",
        target_type="asset",
        target_id=asset_id,
        target_label=name,
        request=request,
    )
    db.commit()
    return success_response(message="Asset deleted from library.")


# ---------- Invitations, RSVPs, Messages Moderation ----------
@router.get("/invitations")
def admin_list_invitations(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(Invitation).options(joinedload(Invitation.owner), joinedload(Invitation.template))
    if status_filter and status_filter != "all":
        query = query.filter(Invitation.status == status_filter)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(Invitation.title.ilike(term), Invitation.slug.ilike(term)))

    total = query.count()
    rows = query.order_by(Invitation.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    items = [
        {
            "id": inv.id,
            "title": inv.title,
            "slug": inv.slug,
            "status": inv.status,
            "views_count": inv.views_count,
            "owner_name": inv.owner.full_name if inv.owner else "",
            "template_name": inv.template.name if inv.template else "Custom",
            "created_at": inv.created_at.isoformat(),
        }
        for inv in rows
    ]
    return paginated_response(items=items, total=total, page=page, page_size=page_size)


@router.post("/invitations/{invitation_id}/unpublish")
def admin_unpublish_invitation(
    invitation_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    inv = db.query(Invitation).filter(Invitation.id == invitation_id).first()
    if not inv:
        raise AppException(status_code=404, message="Invitation not found.", code="INVITATION_NOT_FOUND")
    inv.status = "draft"
    log_admin_action(
        db,
        admin_id=admin.id,
        action="invitation_unpublished",
        target_type="invitation",
        target_id=inv.id,
        target_label=inv.slug,
        request=request,
    )
    db.commit()
    return success_response(message="Invitation unpublished for moderation.")


@router.delete("/invitations/{invitation_id}")
def admin_delete_invitation(
    invitation_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    inv = db.query(Invitation).filter(Invitation.id == invitation_id).first()
    if not inv:
        raise AppException(status_code=404, message="Invitation not found.", code="INVITATION_NOT_FOUND")
    slug = inv.slug
    db.delete(inv)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="invitation_deleted",
        target_type="invitation",
        target_id=invitation_id,
        target_label=slug,
        request=request,
    )
    db.commit()
    return success_response(message="Invitation deleted.")


@router.get("/rsvps")
def admin_list_rsvps(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = (
        db.query(RsvpResponse, Invitation.title, Invitation.slug)
        .join(Invitation, RsvpResponse.invitation_id == Invitation.id)
        .order_by(RsvpResponse.created_at.desc())
        .limit(200)
        .all()
    )
    items = [
        {
            "id": r.id,
            "invitation_title": title,
            "invitation_slug": slug,
            "guest_name": r.guest_name,
            "attendance_status": r.attendance_status,
            "num_attendees": r.num_attendees,
            "created_at": r.created_at.isoformat(),
        }
        for r, title, slug in rows
    ]
    return success_response(data=items)


@router.get("/messages")
def admin_list_messages(
    status_filter: Optional[str] = Query(None, alias="status"),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(GuestMessage, Invitation.title).join(Invitation, GuestMessage.invitation_id == Invitation.id)
    if status_filter and status_filter != "all":
        query = query.filter(GuestMessage.status == status_filter)
    rows = query.order_by(GuestMessage.created_at.desc()).limit(200).all()
    items = [
        {
            "id": m.id,
            "invitation_title": title,
            "guest_name": m.guest_name,
            "message": m.message,
            "status": m.status,
            "is_flagged": m.is_flagged,
            "created_at": m.created_at.isoformat(),
        }
        for m, title in rows
    ]
    return success_response(data=items)


@router.patch("/messages/{message_id}")
def admin_moderate_message(
    message_id: int,
    payload: GuestMessageModeration,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    msg = db.query(GuestMessage).filter(GuestMessage.id == message_id).first()
    if not msg:
        raise AppException(status_code=404, message="Message not found.", code="MESSAGE_NOT_FOUND")
    msg.status = payload.status
    if payload.is_flagged is not None:
        msg.is_flagged = payload.is_flagged
    log_admin_action(
        db,
        admin_id=admin.id,
        action="message_moderated",
        target_type="guest_message",
        target_id=msg.id,
        target_label=msg.guest_name,
        metadata={"status": payload.status},
        request=request,
    )
    db.commit()
    return success_response(message="Message moderated.")


@router.delete("/messages/{message_id}")
def admin_delete_message(
    message_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    msg = db.query(GuestMessage).filter(GuestMessage.id == message_id).first()
    if not msg:
        raise AppException(status_code=404, message="Message not found.", code="MESSAGE_NOT_FOUND")
    gname = msg.guest_name
    db.delete(msg)
    log_admin_action(
        db,
        admin_id=admin.id,
        action="message_deleted",
        target_type="guest_message",
        target_id=message_id,
        target_label=gname,
        request=request,
    )
    db.commit()
    return success_response(message="Message deleted.")


# ---------- Website Settings & CMS Content ----------
@router.get("/settings")
def admin_get_settings(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(WebsiteSetting).order_by(WebsiteSetting.setting_key.asc()).all()
    return success_response(
        data=[
            {
                "id": r.id,
                "setting_key": r.setting_key,
                "setting_value_json": r.setting_value_json,
                "description": r.description,
                "updated_at": r.updated_at.isoformat(),
            }
            for r in rows
        ]
    )


@router.put("/settings")
def admin_bulk_update_settings(
    payload: Dict[str, Any] = Body(...),
    request: Request = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    for key, val in payload.items():
        if not isinstance(val, dict):
            continue
        row = db.query(WebsiteSetting).filter(WebsiteSetting.setting_key == key).first()
        if not row:
            db.add(WebsiteSetting(setting_key=key, setting_value_json=val))
        else:
            row.setting_value_json = val
    log_admin_action(
        db,
        admin_id=admin.id,
        action="settings_updated",
        target_type="website_setting",
        target_label=",".join(payload.keys()),
        request=request,
    )
    db.commit()
    return success_response(message="Website settings updated.")


@router.put("/settings/{setting_key}")
def admin_update_setting(
    setting_key: str,
    payload: WebsiteSettingUpdate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(WebsiteSetting).filter(WebsiteSetting.setting_key == setting_key).first()
    if not row:
        row = WebsiteSetting(
            setting_key=setting_key,
            setting_value_json=payload.setting_value_json,
            description=payload.description,
        )
        db.add(row)
    else:
        row.setting_value_json = payload.setting_value_json
        if payload.description is not None:
            row.description = payload.description
    log_admin_action(
        db,
        admin_id=admin.id,
        action="settings_updated",
        target_type="website_setting",
        target_label=setting_key,
        request=request,
    )
    db.commit()
    return success_response(message="Website settings saved.")


@router.get("/content")
def admin_get_content(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sections = db.query(WebsiteContent).order_by(WebsiteContent.section_key.asc()).all()
    testimonials = db.query(Testimonial).order_by(Testimonial.sort_order.asc(), Testimonial.id.asc()).all()
    faqs = db.query(FaqItem).order_by(FaqItem.sort_order.asc(), FaqItem.id.asc()).all()
    return success_response(
        data={
            "sections": [WebsiteContentSchema.model_validate(s).model_dump(mode="json") for s in sections],
            "testimonials": [TestimonialSchema.model_validate(t).model_dump(mode="json") for t in testimonials],
            "faqs": [FaqItemSchema.model_validate(f).model_dump(mode="json") for f in faqs],
        }
    )


@router.put("/content")
def admin_update_content(
    payload: Dict[str, Any] = Body(...),
    request: Request = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    # Support either { section_key, title, subtitle, body, content_json } OR { section_key: { ... } }
    updated_keys = []
    if "section_key" in payload and isinstance(payload["section_key"], str):
        items_to_save = [(payload["section_key"], payload)]
    else:
        items_to_save = [(k, v) for k, v in payload.items() if isinstance(v, dict)]

    for sec_key, sec_data in items_to_save:
        clean = WebsiteContentWrite.model_validate(
            {
                "title": sec_data.get("title", ""),
                "subtitle": sec_data.get("subtitle", ""),
                "body": sec_data.get("body", ""),
                "content_json": sec_data.get("content_json", {}),
            }
        )
        row = db.query(WebsiteContent).filter(WebsiteContent.section_key == sec_key).first()
        if not row:
            row = WebsiteContent(section_key=sec_key, **clean.model_dump())
            db.add(row)
        else:
            row.title = clean.title
            row.subtitle = clean.subtitle
            row.body = clean.body
            row.content_json = clean.content_json
        updated_keys.append(sec_key)

    log_admin_action(
        db,
        admin_id=admin.id,
        action="content_updated",
        target_type="website_content",
        target_label=",".join(updated_keys),
        request=request,
    )
    db.commit()
    return admin_get_content(admin=admin, db=db)


@router.put("/content/{section_key}")
def admin_update_content_section(
    section_key: str,
    payload: WebsiteContentWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(WebsiteContent).filter(WebsiteContent.section_key == section_key).first()
    if not row:
        row = WebsiteContent(section_key=section_key, **payload.model_dump())
        db.add(row)
    else:
        row.title = payload.title
        row.subtitle = payload.subtitle
        row.body = payload.body
        row.content_json = payload.content_json
    log_admin_action(
        db,
        admin_id=admin.id,
        action="content_updated",
        target_type="website_content",
        target_label=section_key,
        request=request,
    )
    db.commit()
    db.refresh(row)
    return success_response(
        data=WebsiteContentSchema.model_validate(row).model_dump(mode="json"),
        message="Content section updated.",
    )


@router.post("/testimonials", status_code=status.HTTP_201_CREATED)
def admin_create_testimonial(
    payload: TestimonialWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = Testimonial(**payload.model_dump())
    db.add(item)
    db.flush()
    log_admin_action(
        db,
        admin_id=admin.id,
        action="testimonial_created",
        target_type="testimonial",
        target_id=item.id,
        target_label=item.couple_name,
        request=request,
    )
    db.commit()
    db.refresh(item)
    return success_response(data=TestimonialSchema.model_validate(item).model_dump(mode="json"), message="Testimonial added.")


@router.delete("/testimonials/{item_id}")
def admin_delete_testimonial(
    item_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.query(Testimonial).filter(Testimonial.id == item_id).first()
    if not item:
        raise AppException(status_code=404, message="Testimonial not found.", code="NOT_FOUND")
    label = item.couple_name
    db.delete(item)
    log_admin_action(db, admin_id=admin.id, action="testimonial_deleted", target_type="testimonial", target_id=item_id, target_label=label, request=request)
    db.commit()
    return success_response(message="Testimonial deleted.")


@router.post("/faqs", status_code=status.HTTP_201_CREATED)
def admin_create_faq(
    payload: FaqItemWrite,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = FaqItem(**payload.model_dump())
    db.add(item)
    db.flush()
    log_admin_action(
        db,
        admin_id=admin.id,
        action="faq_created",
        target_type="faq",
        target_id=item.id,
        target_label=item.question[:120],
        request=request,
    )
    db.commit()
    db.refresh(item)
    return success_response(data=FaqItemSchema.model_validate(item).model_dump(mode="json"), message="FAQ added.")


@router.delete("/faqs/{item_id}")
def admin_delete_faq(
    item_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.query(FaqItem).filter(FaqItem.id == item_id).first()
    if not item:
        raise AppException(status_code=404, message="FAQ not found.", code="NOT_FOUND")
    label = item.question[:120]
    db.delete(item)
    log_admin_action(db, admin_id=admin.id, action="faq_deleted", target_type="faq", target_id=item_id, target_label=label, request=request)
    db.commit()
    return success_response(message="FAQ deleted.")


# ---------- Admin Activity Logs ----------
@router.get("/activity-logs")
def admin_list_activity_logs(
    action: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(AdminActivityLog).options(joinedload(AdminActivityLog.admin))
    if action and action != "all":
        query = query.filter(AdminActivityLog.action == action)
    total = query.count()
    logs = query.order_by(AdminActivityLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    items = []
    for log in logs:
        d = AdminActivityLogSchema.model_validate(log).model_dump(mode="json")
        d["admin_email"] = log.admin.email if log.admin else "system"
        d["admin_name"] = log.admin.full_name if log.admin else "System"
        items.append(d)
    return paginated_response(items=items, total=total, page=page, page_size=page_size)
