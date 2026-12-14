import os
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.responses import AppException, success_response
from app.db.session import get_db
from app.models.models import DesignAsset, User
from app.schemas.schemas import DesignAssetSchema
from app.services.cloudinary_service import (
    ALLOWED_EXTENSIONS,
    LOCAL_UPLOAD_ROOT,
    delete_cloudinary_asset,
    inpaint_image_text_region,
    validate_and_upload_image,
)
from app.services.ocr_service import detect_and_extract_image_text

router = APIRouter(prefix="/uploads", tags=["Media Uploads"])
assets_router = APIRouter(prefix="/assets", tags=["Design Assets"])


def _record_uploaded_asset(
    db: Session,
    user: User,
    uploaded: dict,
    filename: str,
    asset_type: str = "image",
    category: str = "Uploads",
) -> DesignAsset:
    asset = DesignAsset(
        user_id=user.id,
        asset_type=asset_type,
        category=category,
        name=filename or "Uploaded Image",
        url=uploaded["image_url"],
        cloudinary_public_id=uploaded.get("cloudinary_public_id"),
        tags_json=[],
        is_system=False,
        is_active=True,
        width=uploaded.get("width"),
        height=uploaded.get("height"),
    )
    db.add(asset)
    return asset


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    folder: str = Form("wedly/invitations"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    safe_folder = (
        "wedly/templates"
        if (folder == "wedly/templates" and current_user.role == "admin")
        else f"wedly/users/{current_user.id}"
    )
    uploaded = await validate_and_upload_image(file, folder=safe_folder)
    asset = _record_uploaded_asset(db, current_user, uploaded, file.filename or "image")
    db.commit()
    db.refresh(asset)
    return success_response(
        data={**uploaded, "asset_id": asset.id},
        message="Image uploaded successfully.",
    )


@router.post("/images", status_code=status.HTTP_201_CREATED)
async def upload_multiple_images(
    files: Optional[List[UploadFile]] = File(None),
    file: Optional[UploadFile] = File(None),
    folder: str = Form("wedly/invitations"),
    asset_type: str = Form("image"),
    category: str = Form("Uploads"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    incoming: List[UploadFile] = []
    if files:
        incoming.extend(files)
    if file:
        incoming.append(file)
    if not incoming:
        raise AppException(status_code=400, message="No image file provided.", code="NO_FILE")

    safe_folder = (
        "wedly/templates"
        if (folder == "wedly/templates" and current_user.role == "admin")
        else f"wedly/users/{current_user.id}"
    )

    created_assets = []
    for f in incoming[:10]:
        uploaded = await validate_and_upload_image(f, folder=safe_folder)
        asset = _record_uploaded_asset(
            db,
            current_user,
            uploaded,
            f.filename or "Uploaded Image",
            asset_type=asset_type,
            category=category,
        )
        db.flush()
        created_assets.append(asset)

    db.commit()
    serialized = [DesignAssetSchema.model_validate(a).model_dump(mode="json") for a in created_assets]
    return success_response(
        data={"assets": serialized, "asset": serialized[0] if serialized else None},
        message=f"Uploaded {len(serialized)} image(s) successfully.",
    )


class InpaintRegionRequest(BaseModel):
    image_url: str
    x: float
    y: float
    width: float
    height: float
    canvas_width: float = 420.0
    canvas_height: float = 620.0
    fit: str = "cover"
    folder: str = "wedly/invitations"


@router.post("/inpaint-region")
def inpaint_region_endpoint(
    payload: InpaintRegionRequest,
    current_user: User = Depends(get_current_user),
):
    safe_folder = (
        "wedly/templates"
        if (payload.folder == "wedly/templates" and current_user.role == "admin")
        else f"wedly/users/{current_user.id}"
    )
    cleaned = inpaint_image_text_region(
        image_url=payload.image_url,
        x=payload.x,
        y=payload.y,
        width=payload.width,
        height=payload.height,
        canvas_width=payload.canvas_width,
        canvas_height=payload.canvas_height,
        fit=payload.fit,
        folder=safe_folder,
    )
    return success_response(
        data=cleaned,
        message="Original background preserved and printed text cleared cleanly.",
    )


class ExtractImageTextRequest(BaseModel):
    image_url: str
    canvas_width: float = 420.0
    canvas_height: float = 620.0
    fit: str = "cover"
    folder: str = "wedly/invitations"
    erase_detected_text: bool = True


@router.post("/extract-text")
def extract_image_text_endpoint(
    payload: ExtractImageTextRequest,
    current_user: User = Depends(get_current_user),
):
    safe_folder = (
        "wedly/templates"
        if (payload.folder == "wedly/templates" and current_user.role == "admin")
        else f"wedly/users/{current_user.id}"
    )
    extracted = detect_and_extract_image_text(
        image_url=payload.image_url,
        canvas_width=payload.canvas_width,
        canvas_height=payload.canvas_height,
        fit=payload.fit,
        folder=safe_folder,
        erase_detected_text=payload.erase_detected_text,
    )
    return success_response(
        data=extracted,
        message=f"Detected {extracted['detected_count']} editable text line(s).",
    )


@router.get("/files/{file_path:path}", include_in_schema=False)
def serve_local_uploaded_file(file_path: str):
    cleaned = file_path.replace("\\", "/").lstrip("/")
    if not cleaned or ".." in cleaned.split("/"):
        raise AppException(status_code=400, message="Invalid file path.", code="INVALID_FILE_PATH")

    abs_path = os.path.abspath(os.path.join(LOCAL_UPLOAD_ROOT, *cleaned.split("/")))
    if os.path.commonpath([LOCAL_UPLOAD_ROOT, abs_path]) != LOCAL_UPLOAD_ROOT:
        raise AppException(status_code=403, message="Access denied.", code="FORBIDDEN")

    ext = os.path.splitext(abs_path)[1].lower()
    allowed_serve = ALLOWED_EXTENSIONS | {".pdf"}
    if ext not in allowed_serve or not os.path.isfile(abs_path):
        raise AppException(status_code=404, message="Uploaded file not found.", code="FILE_NOT_FOUND")

    return FileResponse(
        abs_path,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=31536000",
        },
    )


@assets_router.get("")
def list_assets(
    asset_type: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    scope: str = Query("all", description="all | system | mine"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(DesignAsset).filter(DesignAsset.is_active == True)  # noqa: E712

    if scope == "system":
        query = query.filter(DesignAsset.is_system == True)  # noqa: E712
    elif scope == "mine":
        query = query.filter(DesignAsset.user_id == current_user.id)
    else:
        query = query.filter(
            or_(DesignAsset.is_system == True, DesignAsset.user_id == current_user.id)  # noqa: E712
        )

    if asset_type and asset_type != "all":
        query = query.filter(DesignAsset.asset_type == asset_type)
    if category and category != "all":
        query = query.filter(DesignAsset.category == category)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(DesignAsset.name.ilike(term) | DesignAsset.category.ilike(term))

    items = query.order_by(DesignAsset.is_system.desc(), DesignAsset.created_at.desc()).limit(200).all()
    return success_response(
        data=[DesignAssetSchema.model_validate(a).model_dump(mode="json") for a in items]
    )


@assets_router.delete("/{asset_id}")
def delete_asset(
    asset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    asset = db.query(DesignAsset).filter(DesignAsset.id == asset_id).first()
    if not asset:
        raise AppException(status_code=404, message="Asset not found.", code="ASSET_NOT_FOUND")

    if asset.is_system and current_user.role != "admin":
        raise AppException(status_code=403, message="Only administrators can delete system assets.", code="FORBIDDEN")
    if not asset.is_system and asset.user_id != current_user.id and current_user.role != "admin":
        raise AppException(status_code=403, message="You do not have permission to delete this asset.", code="FORBIDDEN")

    if asset.cloudinary_public_id:
        delete_cloudinary_asset(asset.cloudinary_public_id)

    db.delete(asset)
    db.commit()
    return success_response(message="Asset deleted.")
