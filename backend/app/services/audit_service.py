from typing import Any, Dict, Optional

from fastapi import Request
from sqlalchemy.orm import Session

from app.core.rate_limit import get_client_ip
from app.models.models import AdminActivityLog

SENSITIVE_KEYS = {"password", "hashed_password", "token", "access_token", "secret", "reset_token_hash"}


def _sanitize_meta(meta: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not meta:
        return {}
    return {
        str(k): v
        for k, v in meta.items()
        if str(k).lower() not in SENSITIVE_KEYS
    }


def log_admin_action(
    db: Session,
    admin_id: Optional[int],
    action: str,
    target_type: str,
    target_id: Optional[int] = None,
    target_label: str = "",
    metadata: Optional[Dict[str, Any]] = None,
    request: Optional[Request] = None,
) -> AdminActivityLog:
    entry = AdminActivityLog(
        admin_id=admin_id,
        action=action[:80],
        target_type=target_type[:60],
        target_id=target_id,
        target_label=(target_label or "")[:220],
        metadata_json=_sanitize_meta(metadata),
        ip_address=get_client_ip(request) if request is not None else None,
    )
    db.add(entry)
    return entry
