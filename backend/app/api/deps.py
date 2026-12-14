from typing import Optional
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload

from app.core.responses import AppException
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Authentication credentials were not provided.",
            code="NOT_AUTHENTICATED",
        )

    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid or expired authentication token.",
            code="INVALID_TOKEN",
        )

    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid token subject.",
            code="INVALID_TOKEN",
        )

    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="User account no longer exists.",
            code="USER_NOT_FOUND",
        )
    if not user.is_active:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="This account has been deactivated. Please contact support.",
            code="ACCOUNT_DEACTIVATED",
        )
    return user


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not credentials or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        return None
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        return None
    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()  # noqa: E712
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="Administrator privileges are required for this action.",
            code="ADMIN_REQUIRED",
        )
    return current_user
