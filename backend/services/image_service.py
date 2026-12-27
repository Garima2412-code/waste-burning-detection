"""Image upload validation, YOLO preprocessing, and safe media storage (Parts 4, 5, 6)."""

from __future__ import annotations

import hashlib
import io
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Tuple

from PIL import Image, ImageOps, UnidentifiedImageError

from backend import config


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails validation."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class PreprocessResult:
    """Result of preprocessing an image for YOLO inference."""

    image: Image.Image
    original_width: int
    original_height: int
    target_size: int
    scale: float
    pad_x: int
    pad_y: int


def validate_uploaded_image(
    *,
    filename: Optional[str],
    content_type: Optional[str],
    data: bytes,
    max_bytes: int = config.MAX_IMAGE_SIZE_BYTES,
) -> Tuple[Image.Image, str, str]:
    """Validate extension, MIME type, size, and actual image content.

    Returns (opened_pil_image, normalized_extension, sha256_hex).
    Raises ImageValidationError with an appropriate HTTP status code on failure.
    """
    if not data:
        raise ImageValidationError("Uploaded file is empty.", status_code=400)

    if len(data) > max_bytes:
        limit_mb = max_bytes / (1024 * 1024)
        raise ImageValidationError(
            f"Image exceeds maximum allowed size of {limit_mb:.1f} MB.",
            status_code=413,
        )

    ext = Path(filename or "").suffix.lower()
    if ext not in config.ALLOWED_EXTENSIONS:
        raise ImageValidationError(
            f"Unsupported file extension '{ext or 'none'}'. Allowed: .jpg, .jpeg, .png, .webp.",
            status_code=415,
        )

    mime = (content_type or "").split(";")[0].strip().lower()
    if mime and mime not in config.ALLOWED_MIME_TYPES:
        raise ImageValidationError(
            f"Unsupported MIME type '{mime}'. Allowed: image/jpeg, image/png, image/webp.",
            status_code=415,
        )

    # Verify actual image bytes using Pillow
    try:
        with Image.open(io.BytesIO(data)) as probe:
            fmt = (probe.format or "").upper()
            probe.verify()
        img = Image.open(io.BytesIO(data))
        img.load()
        img = ImageOps.exif_transpose(img)
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError) as exc:
        raise ImageValidationError(
            "File content is not a valid, safe, or readable JPG/PNG/WebP image.",
            status_code=400,
        ) from exc
    if fmt not in {"JPEG", "PNG", "WEBP"}:
        raise ImageValidationError(
            f"Decoded image format '{fmt or 'unknown'}' is not supported. Only JPEG, PNG, and WebP are accepted.",
            status_code=415,
        )

    # Ensure extension matches actual format family
    if fmt == "JPEG" and ext not in {".jpg", ".jpeg"}:
        raise ImageValidationError(
            f"File extension '{ext}' does not match JPEG image content.",
            status_code=400,
        )
    if fmt == "PNG" and ext != ".png":
        raise ImageValidationError(
            f"File extension '{ext}' does not match PNG image content.",
            status_code=400,
        )
    if fmt == "WEBP" and ext != ".webp":
        raise ImageValidationError(
            f"File extension '{ext}' does not match WebP image content.",
            status_code=400,
        )

    image_hash = hashlib.sha256(data).hexdigest()
    return img, ext, image_hash


def preprocess_for_yolo(
    image: Image.Image,
    target_size: int = config.YOLO_INPUT_SIZE,
) -> PreprocessResult:
    """Resize image for YOLO while preserving aspect ratio (letterbox) and converting to RGB only if needed."""
    if target_size <= 0:
        raise ValueError("target_size must be positive")

    rgb_image = image if image.mode == "RGB" else image.convert("RGB")
    orig_w, orig_h = rgb_image.size

    scale = min(target_size / orig_w, target_size / orig_h)
    new_w = max(1, int(round(orig_w * scale)))
    new_h = max(1, int(round(orig_h * scale)))

    resized = rgb_image.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGB", (target_size, target_size), (114, 114, 114))
    pad_x = (target_size - new_w) // 2
    pad_y = (target_size - new_h) // 2
    canvas.paste(resized, (pad_x, pad_y))

    return PreprocessResult(
        image=canvas,
        original_width=orig_w,
        original_height=orig_h,
        target_size=target_size,
        scale=scale,
        pad_x=pad_x,
        pad_y=pad_y,
    )


def generate_unique_filename(ext: str, suffix: str = "") -> str:
    """Generate a collision-free filename with UTC timestamp and UUID."""
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    token = uuid.uuid4().hex[:12]
    clean_ext = ext if ext.startswith(".") else f".{ext}"
    return f"{ts}_{token}{suffix}{clean_ext}"


def save_original_image(
    data: bytes,
    ext: str,
    uploads_dir: Optional[Path] = None,
) -> Tuple[Path, str]:
    """Save original uploaded image safely and return (path, public_url)."""
    target_dir = uploads_dir or config.UPLOADS_DIR
    target_dir.mkdir(parents=True, exist_ok=True)

    filename = generate_unique_filename(ext)
    dest = target_dir / filename
    while dest.exists():
        filename = generate_unique_filename(ext)
        dest = target_dir / filename

    dest.write_bytes(data)
    return dest, f"/media/uploads/{filename}"


def save_annotated_image(
    image: Image.Image,
    ext: str = ".jpg",
    outputs_dir: Optional[Path] = None,
) -> Tuple[Path, str]:
    """Save annotated output image with high quality and return (path, public_url)."""
    target_dir = outputs_dir or config.OUTPUTS_DIR
    target_dir.mkdir(parents=True, exist_ok=True)

    ext_lower = ext.lower()
    if ext_lower == ".png":
        out_ext = ".png"
    elif ext_lower == ".webp":
        out_ext = ".webp"
    else:
        out_ext = ".jpg"
    filename = generate_unique_filename(out_ext, suffix="_annotated")
    dest = target_dir / filename
    while dest.exists():
        filename = generate_unique_filename(out_ext, suffix="_annotated")
        dest = target_dir / filename

    rgb = image if image.mode == "RGB" else image.convert("RGB")
    if out_ext == ".png":
        rgb.save(dest, format="PNG", optimize=True)
    elif out_ext == ".webp":
        rgb.save(dest, format="WEBP", quality=92)
    else:
        rgb.save(dest, format="JPEG", quality=95, subsampling=0)

    return dest, f"/media/outputs/{filename}"
