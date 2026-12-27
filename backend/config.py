"""Configuration settings for the WasteWatch AI backend."""

from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent
STORAGE_DIR = Path(os.getenv("WASTEWATCH_STORAGE_DIR", str(BASE_DIR / "storage")))
MEDIA_DIR = STORAGE_DIR / "media"
UPLOADS_DIR = MEDIA_DIR / "uploads"
OUTPUTS_DIR = MEDIA_DIR / "outputs"
DB_PATH = Path(os.getenv("WASTEWATCH_DB_PATH", str(STORAGE_DIR / "wastewatch.db")))

MAX_IMAGE_SIZE_BYTES = int(os.getenv("WASTEWATCH_MAX_IMAGE_BYTES", str(10 * 1024 * 1024)))
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}

YOLO_INPUT_SIZE = int(os.getenv("WASTEWATCH_YOLO_INPUT_SIZE", "640"))
YOLO_MODEL_PATH = os.getenv("YOLO_MODEL_PATH", "")
YOLO_CONFIDENCE_THRESHOLD = float(os.getenv("YOLO_CONFIDENCE_THRESHOLD", "0.25"))
YOLO_IOU_THRESHOLD = float(os.getenv("YOLO_IOU_THRESHOLD", "0.70"))
YOLO_DEVICE = os.getenv("YOLO_DEVICE", "").strip() or None

DEFAULT_CLUSTER_RADIUS_METERS = float(os.getenv("WASTEWATCH_CLUSTER_RADIUS_METERS", "650"))
DEDUP_WINDOW_SECONDS = int(os.getenv("WASTEWATCH_DEDUP_WINDOW_SECONDS", "300"))
DEDUP_RADIUS_METERS = float(os.getenv("WASTEWATCH_DEDUP_RADIUS_METERS", "50"))

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "WASTEWATCH_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000",
    ).split(",")
    if origin.strip()
]


def ensure_directories() -> None:
    """Create storage and media directories if they do not exist."""
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
