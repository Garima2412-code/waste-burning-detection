"""Detection inference, bounding-box formatting, annotation, and incident linking (Parts 7 & 8)."""

from __future__ import annotations

import json
import logging
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw

from backend import config
from backend.services.clustering import haversine_meters, is_valid_coordinate
from backend.services.hotspot_sync import recompute_hotspots_in_db
from backend.services.image_service import PreprocessResult, save_annotated_image

logger = logging.getLogger(__name__)

# Maps raw model class labels to WasteWatch AI canonical event classes.
YOLO_CLASS_MAPPING: Dict[str, str] = {
    "fire": "open_fire",
    "smoke": "smoke_plume",
}

_YOLO_LOCK = threading.Lock()
_YOLO_MODEL: Any = None
_YOLO_MODEL_PATH: Optional[str] = None
_YOLO_LAST_ERROR: Optional[str] = None


def _resolve_model_path(raw_path: str) -> Path:
    """Resolve a configured model path against CWD first, then the repository root."""
    candidate = Path(raw_path).expanduser()
    if candidate.is_absolute() or candidate.exists():
        return candidate.resolve()
    repo_root_candidate = config.BASE_DIR.parent / candidate
    if repo_root_candidate.exists():
        return repo_root_candidate.resolve()
    return candidate.resolve()


def reset_yolo_model_cache() -> None:
    """Clear the cached YOLO model instance and last load error."""
    global _YOLO_MODEL, _YOLO_MODEL_PATH, _YOLO_LAST_ERROR
    with _YOLO_LOCK:
        _YOLO_MODEL = None
        _YOLO_MODEL_PATH = None
        _YOLO_LAST_ERROR = None


def get_yolo_model_status() -> Dict[str, Any]:
    """Return diagnostic information about YOLO configuration and load state."""
    configured_raw = (config.YOLO_MODEL_PATH or "").strip()
    resolved = str(_resolve_model_path(configured_raw)) if configured_raw else None
    with _YOLO_LOCK:
        loaded = _YOLO_MODEL is not None and _YOLO_MODEL_PATH == resolved
        classes = dict(_YOLO_MODEL.names) if loaded and hasattr(_YOLO_MODEL, "names") and isinstance(_YOLO_MODEL.names, dict) else (
            {i: n for i, n in enumerate(_YOLO_MODEL.names)} if loaded and hasattr(_YOLO_MODEL, "names") and isinstance(_YOLO_MODEL.names, (list, tuple)) else None
        )
        error = _YOLO_LAST_ERROR
    return {
        "configured": bool(configured_raw),
        "configured_path": configured_raw or None,
        "resolved_path": resolved,
        "loaded": loaded,
        "detector_backend": "yolo" if loaded else "heuristic_spectral_fallback",
        "classes": classes,
        "confidence_threshold": config.YOLO_CONFIDENCE_THRESHOLD,
        "iou_threshold": config.YOLO_IOU_THRESHOLD,
        "input_size": config.YOLO_INPUT_SIZE,
        "device": config.YOLO_DEVICE,
        "error": error,
    }


def _load_yolo_model(model_path: Optional[str] = None, *, strict: bool = False):
    """Lazily load and cache an Ultralytics YOLO model for the configured path.

    Caches by resolved path in a thread-safe manner so changing
    ``config.YOLO_MODEL_PATH`` at runtime reloads the right weights instead of
    returning a stale model.

    Args:
        model_path: Optional explicit weights path overriding ``config.YOLO_MODEL_PATH``.
        strict: When True, raise descriptive exceptions if weights are missing or invalid.
            When False, log the error, record it for ``get_yolo_model_status()``, and
            return ``None`` so callers can fall back explicitly to the heuristic detector.
    """
    global _YOLO_MODEL, _YOLO_MODEL_PATH, _YOLO_LAST_ERROR

    raw_path = (config.YOLO_MODEL_PATH if model_path is None else model_path) or ""
    raw_path = str(raw_path).strip()
    if not raw_path:
        with _YOLO_LOCK:
            _YOLO_LAST_ERROR = None
        if strict:
            raise ValueError("YOLO_MODEL_PATH is not configured.")
        return None

    resolved = _resolve_model_path(raw_path)
    resolved_str = str(resolved)

    with _YOLO_LOCK:
        if _YOLO_MODEL is not None and _YOLO_MODEL_PATH == resolved_str:
            return _YOLO_MODEL

        # Path changed or no model loaded yet: clear stale cache entry.
        _YOLO_MODEL = None
        _YOLO_MODEL_PATH = None

        if not resolved.exists():
            msg = f"YOLO model weights not found at '{resolved_str}' (configured: '{raw_path}')."
            _YOLO_LAST_ERROR = msg
            logger.error("%s", msg)
            if strict:
                raise FileNotFoundError(msg)
            return None

        if not resolved.is_file():
            msg = f"YOLO model path '{resolved_str}' is not a file."
            _YOLO_LAST_ERROR = msg
            logger.error("%s", msg)
            if strict:
                raise ValueError(msg)
            return None

        try:
            from ultralytics import YOLO  # type: ignore
        except ImportError as exc:
            msg = "ultralytics package is not installed; cannot load YOLO weights."
            _YOLO_LAST_ERROR = msg
            logger.error("%s (%s)", msg, exc)
            if strict:
                raise RuntimeError(msg) from exc
            return None

        try:
            loaded_model = YOLO(resolved_str)
        except Exception as exc:
            msg = f"Failed to load YOLO weights from '{resolved_str}': {exc}"
            _YOLO_LAST_ERROR = msg
            logger.error("%s", msg)
            if strict:
                raise RuntimeError(msg) from exc
            return None

        _YOLO_MODEL = loaded_model
        _YOLO_MODEL_PATH = resolved_str
        _YOLO_LAST_ERROR = None
        logger.info("Loaded YOLO model from '%s' with classes=%s", resolved_str, getattr(loaded_model, "names", None))
        return _YOLO_MODEL


def _validate_threshold(value: float, name: str, *, allow_zero: bool) -> float:
    """Validate confidence or IoU threshold value."""
    val = float(value)
    lower_ok = val >= 0.0 if allow_zero else val > 0.0
    if not (lower_ok and val <= 1.0):
        comparator = "[0.0, 1.0]" if allow_zero else "(0.0, 1.0]"
        raise ValueError(f"{name} must be in {comparator}, got {value!r}.")
    return val


def _map_yolo_class_name(cls_id: int, names: Any) -> str:
    """Resolve raw class label from Ultralytics names mapping and normalize to canonical label."""
    raw_name: Optional[Any] = None
    if isinstance(names, dict):
        raw_name = names.get(cls_id)
    elif isinstance(names, (list, tuple)) and 0 <= cls_id < len(names):
        raw_name = names[cls_id]
    if raw_name is None:
        return f"class_{cls_id}"
    normalized = str(raw_name).strip().lower()
    if not normalized:
        return f"class_{cls_id}"
    return YOLO_CLASS_MAPPING.get(normalized, normalized)


def _map_box_to_original(
    bbox: List[float],
    prep: PreprocessResult,
) -> List[int]:
    """Map [x1, y1, x2, y2] from letterboxed preprocessed space back to original image pixels."""
    if prep.scale <= 0:
        raise ValueError(f"Invalid preprocess scale factor: {prep.scale}")

    bx1, bx2 = (bbox[0], bbox[2]) if bbox[0] <= bbox[2] else (bbox[2], bbox[0])
    by1, by2 = (bbox[1], bbox[3]) if bbox[1] <= bbox[3] else (bbox[3], bbox[1])

    x1 = int(round((bx1 - prep.pad_x) / prep.scale))
    y1 = int(round((by1 - prep.pad_y) / prep.scale))
    x2 = int(round((bx2 - prep.pad_x) / prep.scale))
    y2 = int(round((by2 - prep.pad_y) / prep.scale))

    x1 = max(0, min(prep.original_width - 1, x1))
    y1 = max(0, min(prep.original_height - 1, y1))
    x2 = max(x1 + 1, min(prep.original_width, x2))
    y2 = max(y1 + 1, min(prep.original_height, y2))
    return [x1, y1, x2, y2]


def _box_overlaps_content(bbox: List[float], prep: PreprocessResult) -> bool:
    """Return True if a box in letterboxed space overlaps the unpadded image region."""
    if prep.scale <= 0:
        return False
    bx1, bx2 = (bbox[0], bbox[2]) if bbox[0] <= bbox[2] else (bbox[2], bbox[0])
    by1, by2 = (bbox[1], bbox[3]) if bbox[1] <= bbox[3] else (bbox[3], bbox[1])

    raw_x1 = (bx1 - prep.pad_x) / prep.scale
    raw_y1 = (by1 - prep.pad_y) / prep.scale
    raw_x2 = (bx2 - prep.pad_x) / prep.scale
    raw_y2 = (by2 - prep.pad_y) / prep.scale

    if raw_x2 <= 0.0 or raw_y2 <= 0.0:
        return False
    if raw_x1 >= prep.original_width or raw_y1 >= prep.original_height:
        return False
    return raw_x2 > raw_x1 and raw_y2 > raw_y1


def _run_spectral_detector(prep: PreprocessResult) -> List[Dict[str, Any]]:
    """Lightweight NumPy flame/smoke region analyzer used when no external YOLO weights are configured."""
    arr = np.asarray(prep.image, dtype=np.float32)
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    # Flame signature: bright warm orange/red/yellow pixels
    flame_mask = (r > 195) & (g > 75) & (g < 225) & (b < 110) & ((r - b) > 85)
    # Smoke signature: low-saturation mid-gray haze excluding letterbox padding (114, 114, 114)
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    not_padding = ~(
        (np.abs(r - 114) <= 1) & (np.abs(g - 114) <= 1) & (np.abs(b - 114) <= 1)
    )
    smoke_mask = (
        not_padding
        & ((max_c - min_c) < 24)
        & (r > 125)
        & (r < 225)
    )

    detections: List[Dict[str, Any]] = []
    total_pixels = float(prep.target_size * prep.target_size)

    flame_count = int(np.sum(flame_mask))
    if flame_count >= 120:
        ys, xs = np.where(flame_mask)
        bbox_prep = [float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max())]
        ratio = flame_count / total_pixels
        conf = round(min(0.96, 0.72 + ratio * 2.5), 3)
        det_class = "open_fire" if ratio >= 0.015 else "waste_pile_burning"
        detections.append(
            {
                "class": det_class,
                "confidence": conf,
                "bbox": _map_box_to_original(bbox_prep, prep),
            }
        )

    smoke_count = int(np.sum(smoke_mask))
    if smoke_count >= 450 and smoke_count / total_pixels >= 0.02:
        ys, xs = np.where(smoke_mask)
        bbox_prep = [float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max())]
        ratio = smoke_count / total_pixels
        conf = round(min(0.91, 0.65 + ratio * 1.1), 3)
        detections.append(
            {
                "class": "smoke_plume",
                "confidence": conf,
                "bbox": _map_box_to_original(bbox_prep, prep),
            }
        )

    detections.sort(key=lambda d: d["confidence"], reverse=True)
    return detections


def run_model_inference(
    prep: PreprocessResult,
    *,
    confidence_threshold: Optional[float] = None,
    iou_threshold: Optional[float] = None,
    model: Any = None,
) -> Tuple[List[Dict[str, Any]], str]:
    """Run YOLO model if weights are configured, otherwise run the heuristic spectral fallback.

    Returns (detections, detector_backend) where detector_backend is either
    'yolo' or 'heuristic_spectral_fallback'.
    """
    conf_thresh = _validate_threshold(
        config.YOLO_CONFIDENCE_THRESHOLD if confidence_threshold is None else confidence_threshold,
        "confidence_threshold",
        allow_zero=True,
    )
    iou_thresh = _validate_threshold(
        config.YOLO_IOU_THRESHOLD if iou_threshold is None else iou_threshold,
        "iou_threshold",
        allow_zero=False,
    )

    active_model = model if model is not None else _load_yolo_model()
    if active_model is not None:
        predict_kwargs: Dict[str, Any] = {
            "imgsz": prep.target_size,
            "conf": conf_thresh,
            "iou": iou_thresh,
            "verbose": False,
        }
        if config.YOLO_DEVICE:
            predict_kwargs["device"] = config.YOLO_DEVICE

        results = active_model.predict(prep.image, **predict_kwargs)
        formatted: List[Dict[str, Any]] = []
        fallback_names = getattr(active_model, "names", {})
        for res in results:
            names = getattr(res, "names", None)
            if not names:
                names = fallback_names
            boxes = getattr(res, "boxes", None)
            if boxes is None:
                continue
            for box in boxes:
                raw_conf = float(box.conf[0])
                if raw_conf < conf_thresh:
                    continue
                xyxy = [float(v) for v in box.xyxy[0].tolist()]
                if len(xyxy) != 4 or not _box_overlaps_content(xyxy, prep):
                    continue
                cls_id = int(box.cls[0])
                cls_name = _map_yolo_class_name(cls_id, names)
                formatted.append(
                    {
                        "class": cls_name,
                        "confidence": round(raw_conf, 3),
                        "bbox": _map_box_to_original(xyxy, prep),
                    }
                )
        formatted.sort(key=lambda d: d["confidence"], reverse=True)
        return formatted, "yolo"

    return _run_spectral_detector(prep), "heuristic_spectral_fallback"


def annotate_image(
    original_image: Image.Image,
    detections: List[Dict[str, Any]],
) -> Image.Image:
    """Draw bounding boxes and class/confidence labels onto a copy of the original image."""
    annotated = (
        original_image.copy()
        if original_image.mode == "RGB"
        else original_image.convert("RGB")
    )
    draw = ImageDraw.Draw(annotated)

    palette = {
        "open_fire": "#B84D43",
        "waste_pile_burning": "#D97745",
        "smoke_plume": "#9F8040",
        "mixed_combustion": "#D97745",
    }

    for det in detections:
        x1, y1, x2, y2 = det["bbox"]
        cls_name = det["class"]
        conf = det["confidence"]
        color = palette.get(cls_name, "#D97745")

        draw.rectangle([x1, y1, x2, y2], outline=color, width=3)
        label_text = f"{cls_name} {conf:.0%}"
        text_y = max(0, y1 - 18)
        draw.rectangle([x1, text_y, min(annotated.width, x1 + len(label_text) * 7 + 8), text_y + 18], fill=color)
        draw.text((x1 + 4, text_y + 3), label_text, fill="#FFFFFF")

    return annotated


def determine_risk_level(detections: List[Dict[str, Any]]) -> str:
    """Derive overall risk level from detection classes and confidence scores."""
    if not detections:
        return "normal"
    top = detections[0]
    top_class = top["class"]
    top_conf = top["confidence"]
    if top_class == "open_fire" and top_conf >= 0.85:
        return "high"
    if top_class in {"open_fire", "waste_pile_burning"} and top_conf >= 0.72:
        return "high"
    if top_conf >= 0.65:
        return "moderate"
    return "normal"


def format_detection_response(
    *,
    detections: List[Dict[str, Any]],
    original_image_url: str,
    annotated_image_url: str,
    prep: PreprocessResult,
    detector_backend: str = "heuristic_spectral_fallback",
    incident_id: Optional[str] = None,
    hotspot_id: Optional[str] = None,
    deduplicated: bool = False,
) -> Dict[str, Any]:
    """Build consistent Detection.jsx-compatible JSON response (Part 7)."""
    detected = len(detections) > 0
    top_label = detections[0]["class"] if detected else "no_burning_detected"
    top_confidence = round(float(detections[0]["confidence"]), 3) if detected else 0.0
    risk_level = determine_risk_level(detections)

    return {
        "detected": detected,
        "label": top_label,
        "confidence": top_confidence,
        "risk_level": risk_level,
        "original_image_url": original_image_url,
        "annotated_image_url": annotated_image_url,
        "detections": detections,
        "detector_backend": detector_backend,
        "incident_id": incident_id,
        "hotspot_id": hotspot_id,
        "deduplicated": deduplicated,
        "preprocessed_size": [prep.image.width, prep.image.height],
    }


def _find_duplicate_incident(
    conn: sqlite3.Connection,
    *,
    image_hash: str,
    latitude: float,
    longitude: float,
    timestamp_iso: str,
) -> Optional[Dict[str, Any]]:
    """Return an existing incident if this detection duplicates a recent submission."""
    rows = conn.execute(
        """
        SELECT id, hotspot_id, latitude, longitude, timestamp, image_hash
        FROM incidents
        WHERE image_hash = ?
        ORDER BY created_at DESC
        """,
        (image_hash,),
    ).fetchall()

    try:
        current_dt = datetime.fromisoformat(timestamp_iso.replace("Z", "+00:00"))
    except ValueError:
        current_dt = datetime.now(timezone.utc)

    for row in rows:
        if row["latitude"] is None or row["longitude"] is None:
            continue
        dist = haversine_meters(latitude, longitude, float(row["latitude"]), float(row["longitude"]))
        if dist <= config.DEDUP_RADIUS_METERS:
            try:
                prev_dt = datetime.fromisoformat(str(row["timestamp"]).replace("Z", "+00:00"))
                if abs((current_dt - prev_dt).total_seconds()) <= config.DEDUP_WINDOW_SECONDS:
                    return dict(row)
            except ValueError:
                return dict(row)
    return None


def persist_detection_and_link_incident(
    conn: sqlite3.Connection,
    *,
    image_hash: str,
    original_image_url: str,
    annotated_image_url: str,
    detections: List[Dict[str, Any]],
    prep: PreprocessResult,
    detector_backend: str = "heuristic_spectral_fallback",
    location: str = "",
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    timestamp: Optional[str] = None,
    notes: str = "",
    owner_id: Optional[str] = None,
    reported_by: str = "AI Detection Pipeline",
) -> Dict[str, Any]:
    """Save detection record and, when confirmed with coordinates, create an incident and update hotspots."""
    now_iso = datetime.now(timezone.utc).isoformat()
    ts_iso = timestamp.strip() if timestamp and timestamp.strip() else now_iso

    detected = len(detections) > 0
    top_label = detections[0]["class"] if detected else "no_burning_detected"
    top_confidence = round(float(detections[0]["confidence"]), 3) if detected else 0.0
    risk_level = determine_risk_level(detections)

    incident_id: Optional[str] = None
    hotspot_id: Optional[str] = None
    deduplicated = False

    if detected and is_valid_coordinate(latitude, longitude):
        lat_f = float(latitude)  # type: ignore[arg-type]
        lng_f = float(longitude)  # type: ignore[arg-type]

        existing = _find_duplicate_incident(
            conn,
            image_hash=image_hash,
            latitude=lat_f,
            longitude=lng_f,
            timestamp_iso=ts_iso,
        )
        if existing is not None:
            incident_id = existing["id"]
            hotspot_id = existing["hotspot_id"]
            deduplicated = True
        else:
            incident_id = f"INC-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
            loc_label = location.strip() or f"Field Detection ({lat_f:.4f}, {lng_f:.4f})"
            title = f"{top_label.replace('_', ' ').title()} Detected"

            conn.execute(
                """
                INSERT INTO incidents (
                    id, title, location, zone, latitude, longitude, timestamp,
                    detection_type, confidence, risk_level, status, hotspot_id,
                    reported_by, notes, image_url, annotated_image_url, image_hash,
                    owner_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    incident_id,
                    title,
                    loc_label,
                    "Detected Field Zone",
                    lat_f,
                    lng_f,
                    ts_iso,
                    top_label,
                    top_confidence,
                    risk_level,
                    reported_by,
                    notes.strip(),
                    original_image_url,
                    annotated_image_url,
                    image_hash,
                    owner_id,
                    now_iso,
                ),
            )
            recompute_hotspots_in_db(conn)
            row = conn.execute(
                "SELECT hotspot_id FROM incidents WHERE id = ?",
                (incident_id,),
            ).fetchone()
            hotspot_id = row["hotspot_id"] if row else None

    det_id = f"DET-{uuid.uuid4().hex[:10].upper()}"
    conn.execute(
        """
        INSERT INTO detections (
            id, image_hash, original_image_url, annotated_image_url,
            detected, label, confidence, risk_level, detections_json,
            latitude, longitude, timestamp, incident_id, owner_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            det_id,
            image_hash,
            original_image_url,
            annotated_image_url,
            1 if detected else 0,
            top_label,
            top_confidence,
            risk_level,
            json.dumps(detections),
            float(latitude) if is_valid_coordinate(latitude, longitude) else None,
            float(longitude) if is_valid_coordinate(latitude, longitude) else None,
            ts_iso,
            incident_id,
            owner_id,
            now_iso,
        ),
    )

    return format_detection_response(
        detections=detections,
        original_image_url=original_image_url,
        annotated_image_url=annotated_image_url,
        prep=prep,
        detector_backend=detector_backend,
        incident_id=incident_id,
        hotspot_id=hotspot_id,
        deduplicated=deduplicated,
    )
