import io
import os
import uuid
from typing import Any, Dict

import cloudinary
import cloudinary.uploader
import httpx
from fastapi import UploadFile, status
from PIL import Image, ImageChops, ImageFilter, UnidentifiedImageError

from app.core.config import get_settings
from app.core.responses import AppException

settings = get_settings()

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_IMAGE_WIDTH = 8000
MAX_IMAGE_HEIGHT = 8000
Image.MAX_IMAGE_PIXELS = 25_000_000

LOCAL_UPLOAD_ROOT = os.path.abspath(
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
)


def _clean_env_val(val: str) -> str:
    return (val or "").strip().strip('"').strip("'").strip()


def _configure_cloudinary() -> None:
    cloudinary.config(
        cloud_name=_clean_env_val(settings.CLOUDINARY_CLOUD_NAME),
        api_key=_clean_env_val(settings.CLOUDINARY_API_KEY),
        api_secret=_clean_env_val(settings.CLOUDINARY_API_SECRET),
        secure=True,
    )


def _upload_to_cloudinary(raw_bytes: bytes, **kwargs) -> Dict[str, Any]:
    _configure_cloudinary()
    try:
        return cloudinary.uploader.upload(raw_bytes, **kwargs)
    except Exception as exc:
        msg = str(exc)
        if "invalid signature" in msg.lower():
            raise AppException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                message="Cloudinary Invalid Signature: verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and revealed CLOUDINARY_API_SECRET in Render Environment.",
                code="CLOUDINARY_INVALID_SIGNATURE",
            )
        raise AppException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            message=f"Cloudinary upload failed ({type(exc).__name__}): {msg}",
            code="CLOUDINARY_UPLOAD_FAILED",
        )


def _save_local_binary(raw_bytes: bytes, folder: str, ext: str) -> Dict[str, Any]:
    clean_folder = "/".join(
        part for part in (folder or "wedly/uploads").replace("\\", "/").split("/")
        if part and part not in {".", ".."}
    ) or "wedly/uploads"
    target_dir = os.path.abspath(os.path.join(LOCAL_UPLOAD_ROOT, *clean_folder.split("/")))
    if os.path.commonpath([LOCAL_UPLOAD_ROOT, target_dir]) != LOCAL_UPLOAD_ROOT:
        raise AppException(status_code=400, message="Invalid upload folder path.", code="INVALID_UPLOAD_PATH")

    os.makedirs(target_dir, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    abs_path = os.path.join(target_dir, filename)
    with open(abs_path, "wb") as fh:
        fh.write(raw_bytes)

    rel_path = f"{clean_folder}/{filename}"
    return {
        "image_url": f"/api/uploads/files/{rel_path}",
        "cloudinary_public_id": f"local:{rel_path}",
    }


def _save_local_image(raw_bytes: bytes, folder: str, img_format: str) -> Dict[str, Any]:
    ext = ".jpg" if img_format == "JPEG" else f".{img_format.lower()}"
    saved = _save_local_binary(raw_bytes, folder, ext)
    return {**saved, "format": img_format.lower()}


def upload_image_bytes(
    raw_bytes: bytes,
    folder: str = "wedly/templates",
    img_format: str = "PNG",
    width: int = 0,
    height: int = 0,
) -> Dict[str, Any]:
    if not settings.cloudinary_configured:
        local_saved = _save_local_image(raw_bytes, folder, img_format)
        return {**local_saved, "width": width, "height": height}

    result = _upload_to_cloudinary(
        raw_bytes,
        folder=folder,
        resource_type="image",
    )
    return {
        "image_url": result["secure_url"],
        "cloudinary_public_id": result["public_id"],
        "width": result.get("width", width),
        "height": result.get("height", height),
        "format": result.get("format", img_format.lower()),
    }


def upload_pdf_bytes(raw_bytes: bytes, folder: str = "wedly/templates/pdfs") -> Dict[str, Any]:
    if not settings.cloudinary_configured:
        saved = _save_local_binary(raw_bytes, folder, ".pdf")
        return {"file_url": saved["image_url"], "public_id": saved["cloudinary_public_id"]}

    result = _upload_to_cloudinary(
        raw_bytes,
        folder=folder,
        resource_type="raw",
        format="pdf",
    )
    return {"file_url": result["secure_url"], "public_id": result["public_id"]}


async def validate_and_upload_image(file: UploadFile, folder: str = "wedly/uploads") -> Dict[str, Any]:
    raw_filename = (file.filename or "").strip()
    if ".." in raw_filename or "/" in raw_filename or "\\" in raw_filename:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Invalid filename characters.",
            code="INVALID_FILENAME",
        )

    ext = os.path.splitext(raw_filename)[1].lower()
    if ext and ext not in ALLOWED_EXTENSIONS:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Unsupported file extension. Allowed extensions: .jpg, .jpeg, .png, .webp.",
            code="INVALID_IMAGE_EXTENSION",
        )

    if file.content_type not in ALLOWED_MIME_TYPES:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Unsupported image type. Allowed formats: JPG, PNG, WEBP.",
            code="INVALID_IMAGE_TYPE",
        )

    raw_bytes = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if not raw_bytes or len(raw_bytes) > max_bytes:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message=f"Image file must be between 1 byte and {settings.MAX_UPLOAD_SIZE_MB} MB.",
            code="INVALID_IMAGE_SIZE",
        )

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img.verify()
        img_meta = Image.open(io.BytesIO(raw_bytes))
        img_format = (img_meta.format or "").upper()
        width, height = img_meta.size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Uploaded file is not a valid or readable image.",
            code="CORRUPT_IMAGE",
        )

    if img_format not in ALLOWED_FORMATS:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Unsupported image encoding. Allowed formats: JPEG, PNG, WEBP.",
            code="INVALID_IMAGE_FORMAT",
        )

    if width > MAX_IMAGE_WIDTH or height > MAX_IMAGE_HEIGHT:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message=f"Image dimensions must not exceed {MAX_IMAGE_WIDTH}x{MAX_IMAGE_HEIGHT} pixels.",
            code="IMAGE_DIMENSIONS_TOO_LARGE",
        )

    if not settings.cloudinary_configured:
        local_saved = _save_local_image(raw_bytes, folder, img_format)
        return {
            **local_saved,
            "width": width,
            "height": height,
        }

    result = _upload_to_cloudinary(
        raw_bytes,
        folder=folder,
        resource_type="image",
    )

    return {
        "image_url": result["secure_url"],
        "cloudinary_public_id": result["public_id"],
        "width": result.get("width", width),
        "height": result.get("height", height),
        "format": result.get("format", img_format.lower()),
    }


def delete_cloudinary_asset(public_id: str) -> None:
    if not public_id:
        return
    if public_id.startswith("local:"):
        rel_path = public_id[len("local:"):].lstrip("/\\")
        abs_path = os.path.abspath(os.path.join(LOCAL_UPLOAD_ROOT, *rel_path.split("/")))
        try:
            if os.path.commonpath([LOCAL_UPLOAD_ROOT, abs_path]) == LOCAL_UPLOAD_ROOT and os.path.isfile(abs_path):
                os.remove(abs_path)
        except Exception:
            pass
        return
    if not settings.cloudinary_configured:
        return
    try:
        _configure_cloudinary()
        cloudinary.uploader.destroy(public_id, invalidate=True)
    except Exception:
        pass


def _load_image_from_media_url(image_url: str) -> Image.Image:
    raw_url = (image_url or "").strip()
    marker = "/api/uploads/files/"
    if marker in raw_url:
        rel_path = raw_url.split(marker, 1)[1].split("?", 1)[0].replace("\\", "/").lstrip("/")
        if not rel_path or ".." in rel_path.split("/"):
            raise AppException(status_code=400, message="Invalid image path.", code="INVALID_FILE_PATH")
        abs_path = os.path.abspath(os.path.join(LOCAL_UPLOAD_ROOT, *rel_path.split("/")))
        if os.path.commonpath([LOCAL_UPLOAD_ROOT, abs_path]) != LOCAL_UPLOAD_ROOT or not os.path.isfile(abs_path):
            raise AppException(status_code=404, message="Source image not found.", code="FILE_NOT_FOUND")
        with Image.open(abs_path) as img:
            return img.convert("RGB")

    if raw_url.startswith("https://") and "cloudinary.com" in raw_url and settings.cloudinary_configured:
        resp = httpx.get(raw_url, timeout=15.0)
        if resp.status_code != 200:
            raise AppException(status_code=400, message="Could not download remote image.", code="REMOTE_IMAGE_FAILED")
        with Image.open(io.BytesIO(resp.content)) as img:
            return img.convert("RGB")

    raise AppException(status_code=400, message="Unsupported image source for text removal.", code="UNSUPPORTED_IMAGE_URL")


def _strip_percentile_sample(values):
    if not values:
        return (245, 232, 214)
    rs = sorted(v[0] for v in values)
    gs = sorted(v[1] for v in values)
    bs = sorted(v[2] for v in values)
    idx = min(len(rs) - 1, max(0, len(rs) // 2))
    return (rs[idx], gs[idx], bs[idx])


def _inpaint_pixel_box(img: Image.Image, ix0: int, iy0: int, ix1: int, iy1: int) -> None:
    """In-place smooth convex 4-edge gradient blend over a pixel bounding box."""
    img_w, img_h = img.size
    ix0 = max(0, min(img_w - 2, ix0))
    iy0 = max(0, min(img_h - 2, iy0))
    ix1 = max(ix0 + 2, min(img_w, ix1))
    iy1 = max(iy0 + 2, min(img_h, iy1))

    rw = ix1 - ix0
    rh = iy1 - iy0
    pixels = img.load()

    ring = max(4, min(10, min(rw, rh) // 4 + 3))
    top_edge = [
        _strip_percentile_sample([pixels[px, py] for py in range(max(0, iy0 - ring), max(1, iy0))])
        for px in range(ix0, ix1)
    ]
    bot_edge = [
        _strip_percentile_sample([pixels[px, py] for py in range(min(img_h - 1, iy1), min(img_h, iy1 + ring))])
        for px in range(ix0, ix1)
    ]
    left_edge = [
        _strip_percentile_sample([pixels[px, py] for px in range(max(0, ix0 - ring), max(1, ix0))])
        for py in range(iy0, iy1)
    ]
    right_edge = [
        _strip_percentile_sample([pixels[px, py] for px in range(min(img_w - 1, ix1), min(img_w, ix1 + ring))])
        for py in range(iy0, iy1)
    ]

    patch_img = Image.new("RGB", (rw, rh))
    patch_px = patch_img.load()
    denom_x = max(1.0, float(rw - 1))
    denom_y = max(1.0, float(rh - 1))

    for ry in range(rh):
        v = ry / denom_y
        dist_y = min(ry, rh - 1 - ry) + 1.0
        wy = 1.0 / dist_y
        l_col = left_edge[ry]
        r_col = right_edge[ry]
        for rx in range(rw):
            u = rx / denom_x
            dist_x = min(rx, rw - 1 - rx) + 1.0
            wx = 1.0 / dist_x
            t_col = top_edge[rx]
            b_col = bot_edge[rx]
            wsum = wx + wy

            out_rgb = []
            for c in range(3):
                horiz = (1.0 - u) * l_col[c] + u * r_col[c]
                vert = (1.0 - v) * t_col[c] + v * b_col[c]
                val = int(round((wx * horiz + wy * vert) / wsum))
                out_rgb.append(max(0, min(255, val)))
            patch_px[rx, ry] = (out_rgb[0], out_rgb[1], out_rgb[2])

    feather_px = max(2, min(6, min(rw, rh) // 6))
    mask_img = Image.new("L", (rw, rh), 0)
    mask_px = mask_img.load()
    for ry in range(rh):
        edge_y = min(ry, rh - 1 - ry)
        for rx in range(rw):
            edge_dist = min(edge_y, rx, rw - 1 - rx)
            alpha = 255 if edge_dist >= feather_px else int(round(255.0 * (edge_dist / float(feather_px))))
            mask_px[rx, ry] = alpha
    feathered_mask = mask_img.filter(ImageFilter.GaussianBlur(1.5))

    region_orig = img.crop((ix0, iy0, ix1, iy1))
    blended = Image.composite(patch_img, region_orig, feathered_mask)
    img.paste(blended, (ix0, iy0))


def inpaint_image_text_regions_batch(
    *,
    image_url: str,
    pixel_boxes,
    folder: str = "wedly/templates",
) -> Dict[str, Any]:
    """Erase multiple detected pixel boxes in one pass and save updated image."""
    img = _load_image_from_media_url(image_url)
    img_w, img_h = img.size
    for bx0, by0, bx1, by1 in pixel_boxes:
        _inpaint_pixel_box(img, bx0, by0, bx1, by1)

    out_buf = io.BytesIO()
    img.save(out_buf, format="PNG", optimize=True)
    return upload_image_bytes(
        out_buf.getvalue(),
        folder=folder,
        img_format="PNG",
        width=img_w,
        height=img_h,
    )


def inpaint_image_text_region(
    *,
    image_url: str,
    x: float,
    y: float,
    width: float,
    height: float,
    canvas_width: float = 420.0,
    canvas_height: float = 620.0,
    fit: str = "cover",
    folder: str = "wedly/templates",
) -> Dict[str, Any]:
    """Smoothly clear a text region using convex 4-edge gradient interpolation with zero white overshoot."""
    img = _load_image_from_media_url(image_url)
    img_w, img_h = img.size

    cw = max(1.0, float(canvas_width))
    ch = max(1.0, float(canvas_height))
    scale = min(cw / img_w, ch / img_h) if fit == "contain" else max(cw / img_w, ch / img_h)
    draw_w = img_w * scale
    draw_h = img_h * scale
    off_x = (cw - draw_w) / 2.0
    off_y = (ch - draw_h) / 2.0

    ix0 = max(0, min(img_w - 2, int(round((float(x) - off_x) / scale))))
    iy0 = max(0, min(img_h - 2, int(round((float(y) - off_y) / scale))))
    ix1 = max(ix0 + 2, min(img_w, int(round((float(x) + float(width) - off_x) / scale))))
    iy1 = max(iy0 + 2, min(img_h, int(round((float(y) + float(height) - off_y) / scale))))

    _inpaint_pixel_box(img, ix0, iy0, ix1, iy1)

    out_buf = io.BytesIO()
    img.save(out_buf, format="PNG", optimize=True)
    return upload_image_bytes(
        out_buf.getvalue(),
        folder=folder,
        img_format="PNG",
        width=img_w,
        height=img_h,
    )
