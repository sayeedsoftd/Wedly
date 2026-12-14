import json
import os
import subprocess
import tempfile
import uuid
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image

from app.services.cloudinary_service import _load_image_from_media_url, inpaint_image_text_regions_batch

_OCR_PS_SCRIPT = r"""param([string]$ImgPath)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Await($WinRtTask, $ResultType) {
  $netTask = $asTaskGeneric.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine,Windows.Foundation.UniversalApiContract,ContentType=WindowsRuntime] | Out-Null

$fs = [System.IO.File]::OpenRead($ImgPath)
try {
  $ras = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($fs)
  $dec = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($ras)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
} finally {
  $fs.Dispose()
}
$eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $eng) {
  Write-Output "[]"
  exit 0
}
$res = Await ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
$lines = @()
foreach ($ln in $res.Lines) {
  $txt = ($ln.Text -replace "`r|`n", " ").Trim()
  if (-not $txt) { continue }
  $xs = $ln.Words | ForEach-Object { $_.BoundingRect.X }
  $ys = $ln.Words | ForEach-Object { $_.BoundingRect.Y }
  $x2s = $ln.Words | ForEach-Object { $_.BoundingRect.X + $_.BoundingRect.Width }
  $y2s = $ln.Words | ForEach-Object { $_.BoundingRect.Y + $_.BoundingRect.Height }
  $x0 = ($xs | Measure-Object -Minimum).Minimum
  $y0 = ($ys | Measure-Object -Minimum).Minimum
  $x1 = ($x2s | Measure-Object -Maximum).Maximum
  $y1 = ($y2s | Measure-Object -Maximum).Maximum
  $lines += [PSCustomObject]@{
    text = $txt
    x = [math]::Round($x0, 2)
    y = [math]::Round($y0, 2)
    width = [math]::Round(($x1 - $x0), 2)
    height = [math]::Round(($y1 - $y0), 2)
  }
}
if ($lines.Count -eq 0) {
  Write-Output "[]"
} else {
  ConvertTo-Json -InputObject @($lines) -Compress
}
"""


def _estimate_ink_color(img: Image.Image, ix0: int, iy0: int, ix1: int, iy1: int) -> str:
    """Estimate contrasting text ink color inside the OCR box compared to its outer border."""
    img_w, img_h = img.size
    px = img.load()
    # Sample border avg brightness
    border_vals = []
    for x in range(max(0, ix0 - 3), min(img_w, ix1 + 3), max(1, (ix1 - ix0) // 8 or 1)):
        if iy0 - 2 >= 0:
            border_vals.append(px[x, iy0 - 2])
        if iy1 + 2 < img_h:
            border_vals.append(px[x, iy1 + 2])
    if not border_vals:
        return "#352A29"

    bg_r = sum(c[0] for c in border_vals) / len(border_vals)
    bg_g = sum(c[1] for c in border_vals) / len(border_vals)
    bg_b = sum(c[2] for c in border_vals) / len(border_vals)

    best_rgb = (53, 42, 41)
    best_dist = -1.0
    step_x = max(1, (ix1 - ix0) // 20)
    step_y = max(1, (iy1 - iy0) // 10)
    for y in range(max(0, iy0), min(img_h, iy1), step_y):
        for x in range(max(0, ix0), min(img_w, ix1), step_x):
            r, g, b = px[x, y]
            dist = abs(r - bg_r) + abs(g - bg_g) + abs(b - bg_b)
            if dist > best_dist:
                best_dist = dist
                best_rgb = (r, g, b)

    if best_dist < 25:
        return "#352A29"
    return f"#{best_rgb[0]:02x}{best_rgb[1]:02x}{best_rgb[2]:02x}"


def run_windows_ocr_lines(image_path: str) -> List[Dict[str, Any]]:
    """Run Windows offline OCR on an image file and return line bounding boxes in pixel coordinates."""
    if os.name != "nt" or not os.path.isfile(image_path):
        return []

    ps_file = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".ps1", delete=False, mode="w", encoding="utf-8") as fh:
            fh.write(_OCR_PS_SCRIPT)
            ps_file = fh.name

        proc = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps_file, "-ImgPath", image_path],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=15,
        )
        if proc.returncode != 0:
            return []
        raw_out = (proc.stdout or "").strip()
        if not raw_out:
            return []
        parsed = json.loads(raw_out)
        if isinstance(parsed, dict):
            return [parsed]
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []
    finally:
        if ps_file and os.path.isfile(ps_file):
            try:
                os.unlink(ps_file)
            except OSError:
                pass


def detect_and_extract_image_text(
    *,
    image_url: str,
    canvas_width: float = 420.0,
    canvas_height: float = 620.0,
    fit: str = "contain",
    folder: str = "wedly/templates",
    erase_detected_text: bool = True,
) -> Dict[str, Any]:
    """Detect printed text lines in an uploaded card image, cleanly erase them, and return editable canvas elements."""
    img = _load_image_from_media_url(image_url)
    img_w, img_h = img.size

    # Save a temporary PNG so Windows OCR decoder reads any format cleanly
    tmp_img = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tmp_img = tf.name
        # Upscale small images slightly for sharper OCR accuracy, tracking scale back to original pixels
        ocr_scale = 2.0 if max(img_w, img_h) < 1200 else 1.0
        if ocr_scale > 1.0:
            img.resize((int(img_w * ocr_scale), int(img_h * ocr_scale)), Image.Resampling.LANCZOS).save(tmp_img, format="PNG")
        else:
            img.save(tmp_img, format="PNG")
        raw_lines = run_windows_ocr_lines(tmp_img)
    finally:
        if tmp_img and os.path.isfile(tmp_img):
            try:
                os.unlink(tmp_img)
            except OSError:
                pass

    # Map image pixels -> canvas dimensions
    cw = max(1.0, float(canvas_width))
    ch = max(1.0, float(canvas_height))
    scale = min(cw / img_w, ch / img_h) if fit == "contain" else max(cw / img_w, ch / img_h)
    draw_w = img_w * scale
    draw_h = img_h * scale
    off_x = (cw - draw_w) / 2.0
    off_y = (ch - draw_h) / 2.0

    elements: List[Dict[str, Any]] = []
    inpaint_boxes: List[Tuple[int, int, int, int]] = []

    for idx, ln in enumerate(raw_lines):
        text = str(ln.get("text") or "").strip()
        # Skip single-character specks or pure punctuation artifacts
        if len(text) < 2 or not any(ch.isalnum() for ch in text):
            continue

        px0 = float(ln.get("x", 0)) / ocr_scale
        py0 = float(ln.get("y", 0)) / ocr_scale
        pw = float(ln.get("width", 0)) / ocr_scale
        ph = float(ln.get("height", 0)) / ocr_scale
        if pw < 8 or ph < 6:
            continue
        # Ignore short decorative border/flower edge specks on outer margins
        if len(text) <= 3 and (px0 < img_w * 0.14 or (px0 + pw) > img_w * 0.86):
            continue

        # Generous padding for clean glyph erasure (clamped inside image)
        pad_x = max(4.0, ph * 0.22)
        pad_y = max(3.0, ph * 0.18)
        ix0 = max(0, int(round(px0 - pad_x)))
        iy0 = max(0, int(round(py0 - pad_y)))
        ix1 = min(img_w, int(round(px0 + pw + pad_x)))
        iy1 = min(img_h, int(round(py0 + ph + pad_y)))
        inpaint_boxes.append((ix0, iy0, ix1, iy1))

        ink_hex = _estimate_ink_color(img, int(px0), int(py0), int(px0 + pw), int(py0 + ph))

        # Canvas coordinates (extra horizontal width so editing longer names stays centered cleanly)
        cx_center = off_x + (px0 + pw / 2.0) * scale
        cy_top = off_y + py0 * scale
        c_h = max(24, int(round(ph * scale)) + 10)
        c_w = max(int(round(pw * scale)) + 36, min(int(cw * 0.72), max(140, int(round(pw * scale * 1.45)))))
        c_x = max(8, min(int(cw - c_w - 8), int(round(cx_center - c_w / 2.0))))
        c_y = max(6, min(int(ch - c_h - 6), int(round(cy_top - 4))))

        font_size = max(10, min(42, int(round(ph * scale * 0.85))))
        lower = text.lower()
        kind = "editable_text"
        label = f"Text {len(elements) + 1}"
        if any(m in lower for m in ("january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "202", "pm", "am")):
            label = "Wedding Date / Time"
        elif "&" in text or " and " in lower:
            label = "Couple Names"
        elif any(w in lower for w in ("park", "hall", "hotel", "resort", "palace", "venue", "road", "street")):
            label = "Wedding Venue"
            kind = "editable_venue"

        elements.append(
            {
                "id": f"ocr_txt_{uuid.uuid4().hex[:8]}",
                "type": "text",
                "elementKind": kind,
                "editable": True,
                "name": label,
                "label": label,
                "text": text,
                "x": c_x,
                "y": c_y,
                "width": c_w,
                "height": c_h,
                "fontFamily": "Playfair Display",
                "fontSize": font_size,
                "fontWeight": 600 if font_size >= 18 else 400,
                "fontStyle": "normal",
                "textDecoration": "none",
                "textAlign": "center",
                "color": ink_hex,
                "backgroundColor": "",
                "lineHeight": 1.25,
                "letterSpacing": 0,
                "textTransform": "none",
                "opacity": 1,
                "rotation": 0,
                "zIndex": 2 + len(elements),
                "locked": False,
                "visible": True,
            }
        )

    cleaned_url = image_url
    if erase_detected_text and inpaint_boxes:
        cleaned = inpaint_image_text_regions_batch(
            image_url=image_url,
            pixel_boxes=inpaint_boxes,
            folder=folder,
        )
        cleaned_url = cleaned["image_url"]

    return {
        "image_url": cleaned_url,
        "detected_count": len(elements),
        "elements": elements,
    }
