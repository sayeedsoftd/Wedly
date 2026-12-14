from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.responses import AppException, success_response
from app.core.security import hash_password, verify_password
from app.db.session import get_db
from app.models.models import Favorite, Template, User, UserProfile
from app.schemas.schemas import (
    ChangePasswordRequest,
    FavoriteCreateRequest,
    TemplateListItem,
    UserProfileUpdate,
    UserSummary,
)

router = APIRouter(prefix="/users", tags=["Users & Profile"])
profile_router = APIRouter(prefix="/profile", tags=["Users & Profile"])
favorites_router = APIRouter(prefix="/favorites", tags=["Favorites"])


def _get_profile_response(current_user: User) -> dict:
    return success_response(data=UserSummary.model_validate(current_user).model_dump(mode="json"))


def _update_profile_internal(payload: UserProfileUpdate, current_user: User, db: Session) -> dict:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()

    profile = current_user.profile
    if not profile:
        profile = UserProfile(user_id=current_user.id)
        db.add(profile)
        db.flush()

    for field in ["avatar_url", "phone", "partner_name", "wedding_date", "location", "bio", "preferences_json"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val)

    db.commit()
    refreshed = db.query(User).options(joinedload(User.profile)).filter(User.id == current_user.id).first()
    return success_response(
        data=UserSummary.model_validate(refreshed).model_dump(mode="json"),
        message="Profile updated successfully.",
    )


def _change_password_internal(payload: ChangePasswordRequest, current_user: User, db: Session) -> dict:
    if not current_user.hashed_password or not verify_password(payload.current_password, current_user.hashed_password):
        raise AppException(status_code=400, message="Current password is incorrect.", code="INVALID_PASSWORD")
    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return success_response(message="Password updated successfully.")


def _list_favorites_internal(current_user: User, db: Session) -> dict:
    favs = (
        db.query(Favorite)
        .options(joinedload(Favorite.template).joinedload(Template.category))
        .filter(Favorite.user_id == current_user.id)
        .order_by(Favorite.created_at.desc())
        .all()
    )
    items = [
        TemplateListItem.model_validate(f.template).model_dump(mode="json")
        for f in favs
        if f.template and f.template.is_published
    ]
    return success_response(data=items)


def _add_favorite_internal(template_id: int, current_user: User, db: Session) -> dict:
    template = db.query(Template).filter(Template.id == template_id, Template.is_published == True).first()  # noqa: E712
    if not template:
        raise AppException(status_code=404, message="Template not found.", code="TEMPLATE_NOT_FOUND")

    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.template_id == template_id)
        .first()
    )
    if not existing:
        db.add(Favorite(user_id=current_user.id, template_id=template_id))
        db.commit()
    return success_response(data={"template_id": template_id, "favorited": True}, message="Saved to favorites.")


def _remove_favorite_internal(template_id: int, current_user: User, db: Session) -> dict:
    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.template_id == template_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
    return success_response(data={"template_id": template_id, "favorited": False}, message="Removed from favorites.")


# ---------- /api/users/* routes ----------
@router.get("/profile")
def get_profile(current_user: User = Depends(get_current_user)):
    return _get_profile_response(current_user)


@router.put("/profile")
def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _update_profile_internal(payload, current_user, db)


@router.get("/favorites")
def list_favorites(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _list_favorites_internal(current_user, db)


@router.post("/favorites/{template_id}", status_code=status.HTTP_201_CREATED)
def add_favorite(template_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _add_favorite_internal(template_id, current_user, db)


@router.delete("/favorites/{template_id}")
def remove_favorite(template_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _remove_favorite_internal(template_id, current_user, db)


@router.delete("/account")
def delete_own_account(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role == "admin":
        raise AppException(
            status_code=400,
            message="Administrator accounts cannot be self-deleted.",
            code="ADMIN_DELETE_BLOCKED",
        )
    db.delete(current_user)
    db.commit()
    return success_response(message="Your account and invitations have been permanently deleted.")


# ---------- /api/profile/* routes ----------
@profile_router.get("")
def profile_get(current_user: User = Depends(get_current_user)):
    return _get_profile_response(current_user)


@profile_router.put("")
def profile_update(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _update_profile_internal(payload, current_user, db)


@profile_router.put("/password")
def profile_update_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _change_password_internal(payload, current_user, db)


# ---------- /api/favorites/* routes ----------
@favorites_router.get("")
def favorites_list(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _list_favorites_internal(current_user, db)


@favorites_router.post("", status_code=status.HTTP_201_CREATED)
def favorites_add_body(
    payload: FavoriteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _add_favorite_internal(payload.template_id, current_user, db)


@favorites_router.post("/{template_id}", status_code=status.HTTP_201_CREATED)
def favorites_add_param(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _add_favorite_internal(template_id, current_user, db)


@favorites_router.delete("/{template_id}")
def favorites_remove(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _remove_favorite_internal(template_id, current_user, db)
