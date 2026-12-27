"""Image upload, preprocessing, detection, and incident-linking endpoint (Parts 4-8)."""

from __future__ import annotations

from email.parser import BytesParser
from email.policy import default as email_default_policy
from typing import Any, Dict, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request

from backend.auth import require_operator
from backend.database import db_session
from backend.services.clustering import is_valid_coordinate
from backend.services.detection_service import (
    annotate_image,
    persist_detection_and_link_incident,
    run_model_inference,
)
from backend.services.image_service import (
    ImageValidationError,
    preprocess_for_yolo,
    save_annotated_image,
    save_original_image,
    validate_uploaded_image,
)

router = APIRouter(tags=["detection"])


async def _parse_multipart(request: Request) -> Tuple[Optional[str], Optional[str], bytes, Dict[str, str]]:
    """Parse multipart/form-data using Starlette's form() or stdlib BytesParser fallback."""
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" not in content_type.lower():
        raise HTTPException(
            status_code=400,
            detail="Request must use Content-Type: multipart/form-data.",
        )

    try:
        form = await request.form()
        upload = form.get("file")
        if upload is None or not hasattr(upload, "read"):
            raise HTTPException(status_code=400, detail="Missing 'file' field in form upload.")
        file_bytes = await upload.read()
        fields: Dict[str, str] = {}
        for key, val in form.items():
            if key != "file" and isinstance(val, str):
                fields[key] = val
        return getattr(upload, "filename", None), getattr(upload, "content_type", None), file_bytes, fields
    except AssertionError:
        # python-multipart is not installed; parse raw multipart payload via stdlib email parser
        pass
    except RuntimeError as exc:
        if "python-multipart" not in str(exc):
            raise

    body = await request.body()
    raw_message = (
        f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin-1") + body
    )
    parsed = BytesParser(policy=email_default_policy).parsebytes(raw_message)
    if not parsed.is_multipart():
        raise HTTPException(status_code=400, detail="Invalid multipart/form-data payload.")

    filename: Optional[str] = None
    file_mime: Optional[str] = None
    file_bytes: bytes = b""
    fields = {}
    found_file = False

    for part in parsed.iter_parts():
        name = part.get_param("name", header="content-disposition")
        if name == "file":
            found_file = True
            filename = part.get_filename()
            file_mime = part.get_content_type()
            payload = part.get_payload(decode=True)
            file_bytes = payload if payload is not None else b""
        elif name:
            payload = part.get_payload(decode=True)
            fields[name] = (payload or b"").decode("utf-8", errors="replace")

    if not found_file:
        raise HTTPException(status_code=400, detail="Missing 'file' field in form upload.")

    return filename, file_mime, file_bytes, fields


def _parse_optional_float(value: Optional[str], field_name: str) -> Optional[float]:
    if value is None or not value.strip():
        return None
    try:
        return float(value.strip())
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid numeric value for '{field_name}': {value}",
        ) from exc


@router.post("/detect")
async def detect_waste_burning(
    request: Request,
    current_user: Dict[str, Any] = Depends(require_operator),
) -> Dict[str, Any]:
    """Validate uploaded image, preprocess for YOLO, run detection, save images, and link incident."""
    filename, mime_type, data, fields = await _parse_multipart(request)

    lat = _parse_optional_float(fields.get("latitude"), "latitude")
    lng = _parse_optional_float(fields.get("longitude"), "longitude")
    if (lat is None) != (lng is None):
        raise HTTPException(
            status_code=400,
            detail="Both latitude and longitude must be provided together.",
        )
    if lat is not None and not is_valid_coordinate(lat, lng):
        raise HTTPException(
            status_code=400,
            detail="Invalid coordinates: latitude must be in [-90, 90] and longitude in [-180, 180].",
        )

    try:
        pil_image, ext, image_hash = validate_uploaded_image(
            filename=filename,
            content_type=mime_type,
            data=data,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    _, original_path_url = save_original_image(data, ext)
    prep = preprocess_for_yolo(pil_image)
    detections, detector_backend = run_model_inference(prep)
    annotated = annotate_image(pil_image, detections)
    _, annotated_path_url = save_annotated_image(annotated, ext)

    base_url = str(request.base_url).rstrip("/")
    original_url = f"{base_url}{original_path_url}" if base_url else original_path_url
    annotated_url = f"{base_url}{annotated_path_url}" if base_url else annotated_path_url

    with db_session() as conn:
        result = persist_detection_and_link_incident(
            conn,
            image_hash=image_hash,
            original_image_url=original_url,
            annotated_image_url=annotated_url,
            detections=detections,
            prep=prep,
            detector_backend=detector_backend,
            location=fields.get("location", ""),
            latitude=lat,
            longitude=lng,
            timestamp=fields.get("timestamp"),
            notes=fields.get("notes", ""),
            owner_id=current_user["id"],
            reported_by=current_user["name"],
        )

    return result
