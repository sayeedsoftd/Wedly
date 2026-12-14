import os
from typing import Any, Dict, List

import fitz  # PyMuPDF
from fastapi import UploadFile, status

from app.core.responses import AppException
from app.services.cloudinary_service import upload_image_bytes, upload_pdf_bytes

MAX_PDF_SIZE_BYTES = 20 * 1024 * 1024
MAX_PDF_PAGES = 20
DEFAULT_PAGE_TYPES = ["cover", "message", "events", "story", "gallery_rsvp"]
DEFAULT_PAGE_TITLES = [
    "Wedding Cover",
    "Invitation Message",
    "Event Schedule",
    "Couple Story",
    "Gallery and RSVP",
]


def compute_canvas_dimensions(src_width: float, src_height: float) -> Dict[str, Any]:
    safe_w = max(1.0, float(src_width or 420))
    safe_h = max(1.0, float(src_height or 620))
    ratio = safe_h / safe_w
    if safe_w > safe_h:
        width = 560
        height = max(240, min(900, round(width * ratio)))
        orientation = "landscape"
    else:
        width = 420
        height = max(280, min(900, round(width * ratio)))
        orientation = "portrait"
    return {
        "width": int(width),
        "height": int(height),
        "orientation": orientation,
    }


async def parse_and_import_pdf_template(file: UploadFile) -> Dict[str, Any]:
    raw_name = (file.filename or "").strip()
    if ".." in raw_name or "/" in raw_name or "\\" in raw_name:
        raise AppException(status_code=400, message="Invalid PDF filename.", code="INVALID_FILENAME")

    ext = os.path.splitext(raw_name)[1].lower()
    if ext != ".pdf" and file.content_type not in {"application/pdf", "application/x-pdf"}:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Unsupported file type. Please upload a valid PDF (.pdf) file.",
            code="INVALID_PDF_TYPE",
        )

    raw_bytes = await file.read()
    if not raw_bytes or len(raw_bytes) > MAX_PDF_SIZE_BYTES:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="PDF file must be between 1 byte and 20 MB.",
            code="INVALID_PDF_SIZE",
        )

    if not raw_bytes.lstrip().startswith(b"%PDF-"):
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Uploaded file does not have a valid PDF signature.",
            code="CORRUPT_PDF",
        )

    try:
        doc = fitz.open(stream=raw_bytes, filetype="pdf")
    except Exception:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Could not read PDF file. The file may be corrupted or unsupported.",
            code="CORRUPT_PDF",
        )

    try:
        if doc.needs_pass:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                message="Password-protected PDFs cannot be imported. Please upload an unlocked PDF.",
                code="ENCRYPTED_PDF",
            )
        page_count = len(doc)
        if page_count == 0:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                message="The uploaded PDF contains no pages.",
                code="EMPTY_PDF",
            )

        pdf_stored = upload_pdf_bytes(raw_bytes, folder="wedly/templates/pdfs")
        imported_pages: List[Dict[str, Any]] = []
        render_limit = min(page_count, MAX_PDF_PAGES)

        for idx in range(render_limit):
            page = doc[idx]
            rect = page.rect
            dims = compute_canvas_dimensions(rect.width, rect.height)
            coord_scale_x = dims["width"] / max(rect.width, 1.0)
            coord_scale_y = dims["height"] / max(rect.height, 1.0)

            # Extract embedded vector text blocks so Admin/Users can click and edit them directly in the sidebar form
            extracted_elements: List[Dict[str, Any]] = []
            try:
                text_dict = page.get_text("dict")
                z_idx = 2
                for block in text_dict.get("blocks", []):
                    if block.get("type") != 0:
                        continue
                    lines = block.get("lines", [])
                    if not lines:
                        continue
                    block_text_parts = []
                    max_font = 16.0
                    is_bold = False
                    sample_color = "#352A29"
                    bx0, by0, bx1, by1 = block.get("bbox", (0, 0, 0, 0))
                    for ln in lines:
                        spans = ln.get("spans", [])
                        ln_str = "".join(sp.get("text", "") for sp in spans).strip()
                        if ln_str:
                            block_text_parts.append(ln_str)
                        for sp in spans:
                            sz = float(sp.get("size", 14.0))
                            if sz > max_font:
                                max_font = sz
                            if "bold" in (sp.get("font") or "").lower() or (sp.get("flags", 0) & 16):
                                is_bold = True
                            c_int = sp.get("color")
                            if isinstance(c_int, int):
                                sample_color = f"#{c_int:06x}"
                    full_text = "\n".join(block_text_parts).strip()
                    if not full_text or len(extracted_elements) >= 30:
                        continue
                    ex = max(8, int(round(bx0 * coord_scale_x)) - 4)
                    ey = max(8, int(round(by0 * coord_scale_y)) - 2)
                    ew = max(60, min(dims["width"] - 16, int(round((bx1 - bx0) * coord_scale_x)) + 16))
                    eh = max(24, int(round((by1 - by0) * coord_scale_y)) + 8)
                    extracted_elements.append(
                        {
                            "id": f"pdf_txt_{idx + 1}_{len(extracted_elements) + 1}",
                            "type": "text",
                            "elementKind": "editable_text",
                            "editable": True,
                            "name": f"Text {len(extracted_elements) + 1}",
                            "label": f"Text {len(extracted_elements) + 1}",
                            "text": full_text,
                            "x": ex,
                            "y": ey,
                            "width": ew,
                            "height": eh,
                            "fontFamily": "Playfair Display",
                            "fontSize": max(10, min(48, int(round(max_font * coord_scale_y)))),
                            "fontWeight": 700 if is_bold else 400,
                            "fontStyle": "normal",
                            "textDecoration": "none",
                            "textAlign": "center",
                            "color": sample_color,
                            "lineHeight": 1.3,
                            "letterSpacing": 0,
                            "textTransform": "none",
                            "opacity": 1,
                            "rotation": 0,
                            "zIndex": z_idx,
                            "locked": False,
                            "visible": True,
                        }
                    )
                    z_idx += 1
                    # Sample nearby pixel color so PDF text redaction matches background cleanly
                    try:
                        page.add_redact_annot(fitz.Rect(bx0 - 1, by0 - 1, bx1 + 1, by1 + 1), fill=False)
                    except Exception:
                        pass
                if extracted_elements:
                    try:
                        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE)
                    except Exception:
                        extracted_elements = []
            except Exception:
                extracted_elements = []

            # Render at crisp high-DPI (~1280px+ longest dimension)
            scale = min(2.6, max(1.8, 1280.0 / max(rect.width, rect.height, 1.0)))
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
            png_bytes = pix.tobytes("png")

            uploaded_img = upload_image_bytes(
                png_bytes,
                folder="wedly/templates/pdf-pages",
                img_format="PNG",
                width=pix.width,
                height=pix.height,
            )

            default_type = DEFAULT_PAGE_TYPES[idx] if idx < len(DEFAULT_PAGE_TYPES) else "custom"
            default_title = DEFAULT_PAGE_TITLES[idx] if idx < len(DEFAULT_PAGE_TITLES) else f"Page {idx + 1}"

            imported_pages.append(
                {
                    "page_number": idx + 1,
                    "title": default_title,
                    "page_type": default_type,
                    "width": dims["width"],
                    "height": dims["height"],
                    "orientation": dims["orientation"],
                    "rendered_width_px": pix.width,
                    "rendered_height_px": pix.height,
                    "image_url": uploaded_img["image_url"],
                    "cloudinary_public_id": uploaded_img.get("cloudinary_public_id"),
                    "elements": extracted_elements,
                }
            )

        return {
            "source_pdf_url": pdf_stored["file_url"],
            "source_pdf_public_id": pdf_stored.get("public_id"),
            "total_pages": page_count,
            "imported_count": len(imported_pages),
            "truncated": page_count > MAX_PDF_PAGES,
            "pages": imported_pages,
        }
    finally:
        doc.close()
