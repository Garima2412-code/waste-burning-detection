# waste-burning-detection

WasteWatch AI — waste-burning detection, hotspot clustering, and municipal intervention tracking.

## Backend Setup & Run (Windows PowerShell)

> Note: Python 3.12 is recommended for compatibility with PyTorch, Ultralytics, OpenCV, and Pillow wheels.

### 1. Create and activate a virtual environment

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 2. Install backend dependencies

```powershell
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

### 3. Configure environment variables (optional)

Set any overrides in your PowerShell session before starting the server:

```powershell
# Optional: path to local YOLO weights (.pt files are gitignored and must not be committed)
$env:YOLO_MODEL_PATH = "models/fire_smoke_yolov8n.pt"
$env:YOLO_CONFIDENCE_THRESHOLD = "0.25"
$env:YOLO_IOU_THRESHOLD = "0.70"
$env:WASTEWATCH_YOLO_INPUT_SIZE = "640"

# Optional: allowed CORS origins (comma-separated)
$env:WASTEWATCH_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
```

If `YOLO_MODEL_PATH` is unset or the weights file is missing, the backend explicitly falls back to `heuristic_spectral_fallback` (reported in `detector_backend` on `POST /detect`).

### 4. Run the FastAPI server

```powershell
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```

- API Base URL: `http://localhost:8000` (or `http://127.0.0.1:8000`)
- Health check: `GET http://localhost:8000/health`
- Interactive OpenAPI docs: `http://localhost:8000/docs`
- Accepted image formats on `POST /detect`: `.jpg`, `.jpeg`, `.png`, `.webp` (max 10 MB)

### 5. Run backend tests

```powershell
python -m pytest -v backend\tests
```

### 6. Run the frontend against the live backend

In a second PowerShell terminal:

```powershell
cd frontend
npm ci
$env:VITE_API_BASE_URL = "http://localhost:8000"
$env:VITE_USE_MOCK_DATA = "false"
npm run dev
```
