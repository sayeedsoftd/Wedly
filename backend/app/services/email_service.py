from email.message import EmailMessage
import logging
import smtplib
from typing import Any, Dict

from app.core.config import get_settings

logger = logging.getLogger("wedly.email")


def is_smtp_configured() -> bool:
    settings = get_settings()
    return bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD)


def send_rsvp_owner_notification(
    owner_email: str,
    owner_name: str,
    invitation_title: str,
    guest_name: str,
    attendance_status: str,
    num_attendees: int,
    message: str | None = None,
) -> Dict[str, Any]:
    """Send an optional email notification when SMTP credentials are configured.

    Never claims an email was sent when SMTP is unconfigured or fails.
    """
    settings = get_settings()
    if not is_smtp_configured():
        return {"sent": False, "reason": "smtp_not_configured"}

    if not owner_email:
        return {"sent": False, "reason": "missing_recipient"}

    status_label = {
        "accepts": "Joyfully Accepts",
        "declines": "Regretfully Declines",
        "maybe": "Responded Maybe",
    }.get(attendance_status, attendance_status)

    msg = EmailMessage()
    msg["Subject"] = f"WEDLY RSVP Update: {guest_name} ({status_label})"
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg["To"] = owner_email

    body_lines = [
        f"Hello {owner_name or 'there'},",
        "",
        f"You received a new RSVP response for \"{invitation_title}\":",
        f"- Guest: {guest_name}",
        f"- Response: {status_label}",
        f"- Party Size: {num_attendees}",
    ]
    if message:
        body_lines.append(f"- Message: {message}")
    body_lines.extend(["", "View all responses in your WEDLY Dashboard."])
    msg.set_content("\n".join(body_lines))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=8) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return {"sent": True, "reason": None}
    except Exception as exc:
        logger.warning("Failed to send SMTP RSVP notification to %s: %s", owner_email, exc)
        return {"sent": False, "reason": "smtp_delivery_failed"}
