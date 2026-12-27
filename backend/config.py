"""Configuration settings for the WasteWatch AI backend."""

from pathlib import Path
import os
import secrets

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

# Load backend/.env if present; real environment variables always take precedence.
load_dotenv(BASE_DIR / ".env", override=False)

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

# Authentication & JWT configuration (never hardcoded in source code).
JWT_ISSUER = os.getenv("WASTEWATCH_JWT_ISSUER", "wastewatch-ai")
JWT_EXPIRE_MINUTES = int(os.getenv("WASTEWATCH_JWT_EXPIRE_MINUTES", "480"))
_JWT_SECRET_FILE = STORAGE_DIR / ".jwt_secret"
_EPHEMERAL_SECRET: str | None = None


def get_jwt_secret() -> str:
    """Return the active HS256 signing secret from env or a local gitignored key file."""
    global _EPHEMERAL_SECRET
    env_secret = (os.getenv("WASTEWATCH_JWT_SECRET") or os.getenv("JWT_SECRET_KEY") or "").strip()
    if env_secret:
        return env_secret

    try:
        STORAGE_DIR.mkdir(parents=True, exist_ok=True)
        if _JWT_SECRET_FILE.exists():
            stored = _JWT_SECRET_FILE.read_text(encoding="utf-8").strip()
            if len(stored) >= 32:
                return stored
        generated = secrets.token_urlsafe(48)
        _JWT_SECRET_FILE.write_text(generated, encoding="utf-8")
        try:
            os.chmod(_JWT_SECRET_FILE, 0o600)
        except OSError:
            pass
        return generated
    except OSError:
        if _EPHEMERAL_SECRET is None:
            _EPHEMERAL_SECRET = secrets.token_urlsafe(48)
        return _EPHEMERAL_SECRET


# Optional initial admin bootstrap via environment variables (no hardcoded defaults).
BOOTSTRAP_ADMIN_NAME = os.getenv("WASTEWATCH_ADMIN_NAME", "").strip()
BOOTSTRAP_ADMIN_EMAIL = os.getenv("WASTEWATCH_ADMIN_EMAIL", "").strip()
BOOTSTRAP_ADMIN_PASSWORD = os.getenv("WASTEWATCH_ADMIN_PASSWORD", "")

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
