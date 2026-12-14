import logging
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from fastapi import APIRouter, Depends, Request, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rate_limit import auth_limiter, get_client_ip
from app.core.responses import AppException, success_response
from app.core.security import (
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.db.session import get_db
from app.models.models import User, UserProfile, WebsiteSetting
from app.services.audit_service import log_admin_action
from app.schemas.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserSummary,
)

logger = logging.getLogger("wedly.auth")
settings = get_settings()
router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_auth_user(user: User) -> dict:
    return {
        "user": UserSummary.model_validate(user).model_dump(mode="json"),
        "features": {
            "google_oauth_enabled": settings.google_oauth_configured,
            "cloudinary_enabled": settings.cloudinary_configured,
        },
    }


@router.get("/config")
def get_auth_config():
    return success_response(
        data={
            "google_oauth_enabled": settings.google_oauth_configured,
            "google_client_id": settings.GOOGLE_CLIENT_ID if settings.google_oauth_configured else None,
            "cloudinary_enabled": settings.cloudinary_configured,
        }
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(f"register:{get_client_ip(request)}")
    brand_setting = db.query(WebsiteSetting).filter(WebsiteSetting.setting_key == "brand").first()
    if brand_setting and brand_setting.setting_value_json.get("allow_registrations") is False:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="New registrations are currently paused by the administrator.",
            code="REGISTRATIONS_DISABLED",
        )
    email = payload.email.strip().lower()

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            message="An account with this email address already exists.",
            code="EMAIL_EXISTS",
        )

    user = User(
        email=email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role="user",
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    db.flush()
    db.add(UserProfile(user_id=user.id))
    db.commit()

    user = db.query(User).options(joinedload(User.profile)).filter(User.id == user.id).first()
    token = create_access_token(str(user.id), {"role": user.role})
    return success_response(
        data={
            "access_token": token,
            "token_type": "bearer",
            **_serialize_auth_user(user),
        },
        message="Account created successfully.",
    )


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(f"login:{get_client_ip(request)}")
    email = payload.email.strip().lower()
    user = db.query(User).options(joinedload(User.profile)).filter(User.email == email).first()

    if not user or not user.hashed_password or not verify_password(payload.password, user.hashed_password):
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid email or password.",
            code="INVALID_CREDENTIALS",
        )

    if not user.is_active:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            message="Your account has been deactivated. Contact support for assistance.",
            code="ACCOUNT_DEACTIVATED",
        )

    if user.role == "admin":
        log_admin_action(
            db,
            admin_id=user.id,
            action="admin_login",
            target_type="user",
            target_id=user.id,
            target_label=user.email,
            request=request,
        )
        db.commit()

    token = create_access_token(str(user.id), {"role": user.role})
    return success_response(
        data={
            "access_token": token,
            "token_type": "bearer",
            **_serialize_auth_user(user),
        },
        message="Signed in successfully.",
    )


@router.post("/google")
def google_login(payload: GoogleAuthRequest, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(f"google:{get_client_ip(request)}")
    if not settings.google_oauth_configured:
        raise AppException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            message="Google Sign-In is not configured on this server. Set GOOGLE_CLIENT_ID in environment variables.",
            code="GOOGLE_OAUTH_NOT_CONFIGURED",
        )

    try:
        id_info = google_id_token.verify_oauth2_token(
            payload.id_token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
    except Exception:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid Google authentication token.",
            code="INVALID_GOOGLE_TOKEN",
        )

    google_sub = id_info.get("sub")
    email = (id_info.get("email") or "").strip().lower()
    name = id_info.get("name") or email.split("@")[0]
    picture = id_info.get("picture")

    if not email or not google_sub:
        raise AppException(status_code=400, message="Google account did not provide an email.", code="GOOGLE_NO_EMAIL")

    user = (
        db.query(User)
        .options(joinedload(User.profile))
        .filter((User.google_id == google_sub) | (User.email == email))
        .first()
    )

    if not user:
        user = User(
            email=email,
            hashed_password=None,
            full_name=name,
            role="user",
            is_active=True,
            is_verified=bool(id_info.get("email_verified", True)),
            google_id=google_sub,
        )
        db.add(user)
        db.flush()
        db.add(UserProfile(user_id=user.id, avatar_url=picture))
        db.commit()
        user = db.query(User).options(joinedload(User.profile)).filter(User.id == user.id).first()
    else:
        if not user.is_active:
            raise AppException(status_code=403, message="This account has been deactivated.", code="ACCOUNT_DEACTIVATED")
        if not user.google_id:
            user.google_id = google_sub
        user.is_verified = True
        if user.profile and not user.profile.avatar_url and picture:
            user.profile.avatar_url = picture
        db.commit()

    if user.role == "admin":
        log_admin_action(
            db,
            admin_id=user.id,
            action="admin_login_google",
            target_type="user",
            target_id=user.id,
            target_label=user.email,
            request=request,
        )
        db.commit()

    token = create_access_token(str(user.id), {"role": user.role})
    return success_response(
        data={
            "access_token": token,
            "token_type": "bearer",
            **_serialize_auth_user(user),
        },
        message="Signed in with Google.",
    )


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    auth_limiter.check(f"forgot:{get_client_ip(request)}")
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()

    if user and user.is_active:
        raw_token, token_hash = generate_reset_token()
        user.reset_token_hash = token_hash
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()

        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
        if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
            try:
                msg = EmailMessage()
                msg["Subject"] = "WEDLY — Reset Your Password"
                msg["From"] = settings.SMTP_FROM_EMAIL
                msg["To"] = user.email
                msg.set_content(
                    f"Hello {user.full_name},\n\n"
                    f"Use the link below to reset your WEDLY password (valid for 1 hour):\n{reset_url}\n\n"
                    "If you did not request this, you can safely ignore this email."
                )
                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                    server.starttls()
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                    server.send_message(msg)
            except Exception as exc:
                logger.warning("Failed to send reset email: %s", exc)
        else:
            logger.info("Password reset requested for %s (SMTP not configured). Reset link: %s", email, reset_url)

    return success_response(
        data={"smtp_configured": bool(settings.SMTP_HOST)},
        message="If an account matches that email, password reset instructions have been issued.",
    )


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    token_hash = hash_reset_token(payload.token)
    now = datetime.now(timezone.utc)
    user = db.query(User).filter(User.reset_token_hash == token_hash).first()

    if not user or not user.reset_token_expires_at:
        raise AppException(status_code=400, message="Invalid or expired password reset token.", code="INVALID_RESET_TOKEN")

    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < now:
        raise AppException(status_code=400, message="Password reset token has expired.", code="EXPIRED_RESET_TOKEN")

    user.hashed_password = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.commit()

    return success_response(message="Your password has been updated. You can now sign in.")


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return success_response(data=_serialize_auth_user(current_user))


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.hashed_password and not verify_password(payload.current_password, current_user.hashed_password):
        raise AppException(status_code=400, message="Current password is incorrect.", code="WRONG_PASSWORD")

    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return success_response(message="Password changed successfully.")


@router.post("/logout")
def logout():
    return success_response(message="Logged out successfully.")
