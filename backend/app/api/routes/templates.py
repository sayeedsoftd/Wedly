from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_optional_user
from app.core.responses import AppException, paginated_response, success_response
from app.db.session import get_db
from app.models.models import Favorite, Template, TemplateCategory, User
from app.schemas.schemas import TemplateCategorySchema, TemplateDetail, TemplateListItem

router = APIRouter(prefix="/templates", tags=["Templates"])


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    categories = (
        db.query(TemplateCategory)
        .filter(TemplateCategory.is_active == True)  # noqa: E712
        .order_by(TemplateCategory.sort_order.asc(), TemplateCategory.name.asc())
        .all()
    )
    return success_response(
        data=[TemplateCategorySchema.model_validate(c).model_dump(mode="json") for c in categories]
    )


@router.get("")
def list_templates(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    featured: Optional[bool] = Query(None),
    sort: str = Query("featured", description="featured | popular | newest | name"),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=100),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Template)
        .options(joinedload(Template.category))
        .filter(Template.is_published == True, Template.is_archived == False)  # noqa: E712
    )

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(Template.name.ilike(term) | Template.description.ilike(term))

    if category and category != "all":
        query = query.join(TemplateCategory).filter(TemplateCategory.slug == category)

    if featured is not None:
        query = query.filter(Template.is_featured == featured)

    if sort == "popular":
        query = query.order_by(desc(Template.usage_count), desc(Template.is_featured))
    elif sort == "newest":
        query = query.order_by(desc(Template.created_at))
    elif sort == "name":
        query = query.order_by(asc(Template.name))
    else:
        query = query.order_by(desc(Template.is_featured), desc(Template.usage_count), asc(Template.id))

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    fav_ids = set()
    if current_user:
        fav_rows = db.query(Favorite.template_id).filter(Favorite.user_id == current_user.id).all()
        fav_ids = {row[0] for row in fav_rows}

    serialized = []
    for t in items:
        row = TemplateListItem.model_validate(t).model_dump(mode="json")
        row["is_favorited"] = t.id in fav_ids
        serialized.append(row)

    return paginated_response(items=serialized, total=total, page=page, page_size=page_size)


@router.get("/{id_or_slug}")
def get_template(
    id_or_slug: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Template)
        .options(joinedload(Template.category), joinedload(Template.pages))
    )
    if not current_user or current_user.role != "admin":
        query = query.filter(Template.is_published == True, Template.is_archived == False)  # noqa: E712
    if id_or_slug.isdigit():
        tpl = query.filter(Template.id == int(id_or_slug)).first()
    else:
        tpl = query.filter(Template.slug == id_or_slug).first()

    if not tpl:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")

    data = TemplateDetail.model_validate(tpl).model_dump(mode="json")
    data["is_favorited"] = False
    if current_user:
        fav = (
            db.query(Favorite)
            .filter(Favorite.user_id == current_user.id, Favorite.template_id == tpl.id)
            .first()
        )
        data["is_favorited"] = fav is not None

    return success_response(data=data)
