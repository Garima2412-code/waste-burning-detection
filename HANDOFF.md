# WasteWatch AI — Backend Handoff Messages (Shambhavi Shukla)

> All sample responses below were captured directly from the live FastAPI server (`uvicorn backend.app:app --host 127.0.0.1 --port 8000`) on branch `feature/shambhavi-backend`.
>
> **Important runtime notes:**
> - `models/fire_smoke_yolov8n.pt` is **not present** locally, so no substitute weights were downloaded and live `POST /detect` ran with `"detector_backend": "heuristic_spectral_fallback"`.
> - The two sample upload files tested (`20261225T173859Z_28c81b4f76f4.jpg` and `20261225T173916Z_3689e0a704e8.jpg`) are existing 1672×941 RGB JPEGs from `backend/storage/media/uploads/` (551,543 bytes each, identical SHA-256 hash); the WebP upload was converted in memory from that same JPEG via Pillow.
> - Interactive browser verification against `http://localhost:5173/` could **not** run because Chrome remote debugging (`DevToolsActivePort`) was unavailable on this machine. The Vite dev server did start cleanly (`VITE v6.4.6`, `HTTP 200` on `/` and `/src/services/api.js` with `VITE_USE_MOCK_DATA=false` and `VITE_API_BASE_URL=http://localhost:8000`). All frontend/backend mismatches below are verified from code inspection and live API responses.

---

## A) Message to Garima (Frontend Integration)

Hey Garima — backend updates are ready on branch **`feature/shambhavi-backend`** (branched from `origin/main` with Vaishnavi's YOLO branch merged in; not pushed yet pending approval). No API field names were changed and no frontend files were edited.

**How to run the backend (Windows PowerShell):**
```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
uvicorn backend.app:app --reload --host 127.0.0.1 --port 8000
```
- **Base URL:** `http://localhost:8000` (or `http://127.0.0.1:8000`)
- **Frontend `.env` values:**
  ```env
  VITE_API_BASE_URL=http://localhost:8000
  VITE_USE_MOCK_DATA=false
  ```
- **CORS:** Verified preflight `OPTIONS /detect` and `OPTIONS /interventions/INT-001` from `Origin: http://localhost:5173` return `HTTP 200` with `access-control-allow-origin: http://localhost:5173`, `access-control-allow-credentials: true`.
- **Optional backend env vars:** `YOLO_MODEL_PATH`, `YOLO_CONFIDENCE_THRESHOLD` (`0.25`), `YOLO_IOU_THRESHOLD` (`0.70`), `WASTEWATCH_YOLO_INPUT_SIZE` (`640`), `YOLO_DEVICE`, `WASTEWATCH_CORS_ORIGINS`, `WASTEWATCH_MAX_IMAGE_BYTES` (`10485760`).

**Endpoints (captured live responses):**

1. **`GET /health`** — no params
   ```json
   {
     "status": "ok",
     "service": "wastewatch-ai-backend"
   }
   ```

2. **`POST /detect`** — `multipart/form-data`
   - Required file field: `file` (now accepts `.jpg`, `.jpeg`, `.png`, **`.webp`**, max 10 MB; MIME types `image/jpeg`, `image/jpg`, `image/png`, `image/webp`)
   - Optional text fields: `location`, `latitude`, `longitude` (must be sent together; lat in `[-90, 90]`, lng in `[-180, 180]`), `timestamp` (ISO-8601), `notes`
   - Example response (`200 OK`, JPEG with coords):
     ```json
     {
       "detected": true,
       "label": "open_fire",
       "confidence": 0.803,
       "risk_level": "high",
       "original_image_url": "http://127.0.0.1:8000/media/uploads/20261227T114632Z_2134febd0764.jpg",
       "annotated_image_url": "http://127.0.0.1:8000/media/outputs/20261227T114632Z_651134cab8b3_annotated.jpg",
       "detections": [
         { "class": "open_fire", "confidence": 0.803, "bbox": [21, 340, 1471, 927] },
         { "class": "smoke_plume", "confidence": 0.722, "bbox": [0, 0, 1669, 927] }
       ],
       "detector_backend": "heuristic_spectral_fallback",
       "incident_id": "INC-20261227-C69058",
       "hotspot_id": "HS-01",
       "deduplicated": false,
       "preprocessed_size": [640, 640]
     }
     ```
   - **When `/detect` creates NO incident:**
     - If `detected` is `false` (no detections above threshold), OR
     - If `latitude` and `longitude` are omitted (live check returned `"detected": true`, `"incident_id": null`, `"hotspot_id": null`, `"deduplicated": false`), OR
     - If it matches a duplicate submission (same SHA-256 `image_hash`, within 50 m and 300 s of an existing incident → returns existing `incident_id`/`hotspot_id` with `"deduplicated": true`).
   - **How image URLs work:** `/detect` builds **absolute URLs** from `request.base_url` (`/media/uploads/<filename>` and `/media/outputs/<filename>_annotated.<ext>`). WebP uploads are saved as `.webp` and served with `Content-Type: image/webp` (fixed in `backend/app.py` for Windows). Verified live: `GET` on returned `.jpg` returned `200 image/jpeg` (551,543 / 824,652 bytes) and `.webp` returned `200 image/webp` (462,102 bytes after the MIME fix).

3. **`GET /incidents`** — optional query params: `search`, `start_date`, `end_date`, `detection_type`, `risk_level`, `status`
   - Returns JSON array of incident objects (`id`, `title`, `location`, `zone`, `latitude`, `longitude`, `timestamp`, `detection_type`, `confidence`, `risk_level`, `status`, `hotspot_id`, `reported_by`, `notes`, `image_url`, `annotated_image_url`, `image_hash`, `created_at`). Example (live):
     ```json
     {
       "id": "INC-20261227-D13523",
       "title": "Open Fire Detected",
       "location": "Kogilu Cross",
       "zone": "Detected Field Zone",
       "latitude": 13.13,
       "longitude": 77.61,
       "timestamp": "2026-12-27T11:46:32.982898+00:00",
       "detection_type": "open_fire",
       "confidence": 0.803,
       "risk_level": "high",
       "status": "active",
       "hotspot_id": "HS-02",
       "reported_by": "AI Detection Pipeline",
       "notes": "Live WebP upload test",
       "image_url": "http://127.0.0.1:8000/media/uploads/20261227T114632Z_7a98f186cfb0.webp",
       "annotated_image_url": "http://127.0.0.1:8000/media/outputs/20261227T114632Z_da51d4e2987b_annotated.webp",
       "image_hash": "06c7b1df8ec71eebbf65eaf60a1602377e19567d1328bd4a363ddb4dd2fee0a9",
       "created_at": "2026-12-27T11:46:32.982898+00:00"
     }
     ```

4. **`POST /incidents`** — JSON body (`title`, `location`, `zone`, `latitude`, `longitude`, `timestamp`, `detection_type`, `confidence`, `risk_level`, `status`, `reported_by`, `notes`, `image_url`, `annotated_image_url`); returns `201 Created` (only invalid case tested live: lat without lng → `400`).

5. **`GET /hotspots`** — optional query params: `radius_meters` (`> 0`), `risk_level`
   - Returns JSON array sorted by risk then `incident_count` (example live payload in section C).

6. **`GET /interventions`** — optional query params: `status`, `priority`, `hotspot_id`
   - Returns JSON array sorted by priority, `due_date`, `id` (example live payload in section C).

7. **`PATCH /interventions/{id}`** — JSON body: `{ "status": "pending" | "in_progress" | "completed", "assigned_unit"?: string, "notes"?: string }`
   - Live check: `PATCH /interventions/INT-001` with `{"status": "in_progress"}` returned `200 OK` with the updated record (`"status": "in_progress"`, updated `updated_at`).
   - Missing ID (`INT-999`) returned `404 {"detail": "Intervention 'INT-999' not found."}`.

8. **`GET /dashboard/stats`** — no params
   - Live response after the `PATCH` above:
     ```json
     {
       "total_incidents": 3,
       "total_incidents_delta": "3 active · 0 resolved",
       "active_incidents": 3,
       "critical_incidents": 3,
       "identified_hotspots": 2,
       "critical_hotspots": 1,
       "pending_interventions": 1,
       "in_progress_interventions": 1,
       "completed_interventions": 0,
       "resolved_last_7d": 0,
       "avg_detection_confidence": 0.803,
       "activity_series": { "7d": [...], "14d": [...], "30d": [...] },
       "recent_incidents": [...],
       "priority_interventions": [...]
     }
     ```

**Error formats (captured live):**
- App/validation errors (`400`, `404`, `415`) return `{"detail": "<string>"}`, e.g.:
  - `400`: `{"detail": "Both latitude and longitude must be provided together."}`
  - `400`: `{"detail": "Invalid coordinates: latitude must be in [-90, 90] and longitude in [-180, 180]."}`
  - `400`: `{"detail": "File content is not a valid, safe, or readable JPG/PNG/WebP image."}`
  - `400`: `{"detail": "Request must use Content-Type: multipart/form-data."}`
  - `415`: `{"detail": "Unsupported file extension '.gif'. Allowed: .jpg, .jpeg, .png, .webp."}`
  - `404`: `{"detail": "Intervention 'INT-999' not found."}`
- Pydantic schema validation errors (`422`) return an **array** in `detail`, e.g. `PATCH /interventions/INT-001` with `{"status": "archived"}`:
  ```json
  {
    "detail": [
      {
        "type": "literal_error",
        "loc": ["body", "status"],
        "msg": "Input should be 'pending', 'in_progress' or 'completed'",
        "input": "archived",
        "ctx": { "expected": "'pending', 'in_progress' or 'completed'" }
      }
    ]
  }
  ```

**Frontend/backend mismatches to know about (no frontend files edited):**
1. **Risk labels (`critical` / `low` vs `normal`):** Backend `determine_risk_level` and `classify_hotspot_risk` only emit `high`, `moderate`, or `normal` — never `critical` or `low`. The UI filter tabs include `Critical` (which will always return 0 rows). Meanwhile, `GET /dashboard/stats` counts **both** `high` and `critical` under `critical_incidents` (3) and `critical_hotspots` (1), so KPI cards labeled "critical" include `high`-risk items.
2. **Incident status updates:** `Incidents.jsx` offers status filters `active`, `pending`, `in_progress`, `resolved`, but `POST /detect` always sets `status: "active"` and there is no `PATCH /incidents/{id}` endpoint.
3. **Date filtering timezone mismatch:** `Incidents.jsx` filters `start_date`/`end_date` in IST (`+05:30`), while `GET /incidents` filters by `SUBSTR(timestamp, 1, 10)` (UTC prefix). Events near midnight IST/UTC can disagree between backend and client filters.
4. **Intervention priority query filter:** `GET /interventions?priority=low` won't match backend `"normal"` records (client-side filtering currently works because `Interventions.jsx` calls `getInterventions()` without query params and uses `normalizeRiskLevel`).
5. **`IncidentDetailDrawer.jsx` image URLs:** Renders `incident.annotated_image_url || incident.image_url` directly without `resolveImageUrl(...)`. Works today because `/detect` returns full URLs, but would break if relative URLs are ever stored.
6. **422 error display:** `api.js` `normalizeApiError` falls back to `"Request failed with status 422"` when `detail` is an array instead of a string.
7. **Empty initial database:** Fresh SQLite DB starts with 0 incidents/hotspots/interventions (no seed script). Map defaults to Yelahanka, Bengaluru (`13.1007, 77.5963`).
8. **WebP uploads:** Fixed on the backend (`.webp` validation, annotated `.webp` output, and `image/webp` MIME serving on Windows). `Detection.jsx` checks only `incoming.type` (MIME), not file extension.
9. **Browser UI check status:** Interactive browser verification could not run because Chrome remote debugging wasn't enabled on my machine — please do a quick visual pass in your browser once you pull the branch.

---

## B) Message to Vaishnavi (YOLO Integration & Tests)

Hey Vaishnavi — your branch **`origin/feature/vaishnavi-yolo-detection`** (`2e89ee1`) merged cleanly into **`feature/shambhavi-backend`** with zero conflicts!

**Test results (Python 3.12.10, `.venv`):**
- Before fixes: `24 passed, 1 failed, 3 skipped` (`asgi_helper.py` failed media streaming check because `receive()` sent `http.disconnect` early).
- After fixes: **`27 passed, 3 skipped`** in 3.21s (including new WebP unit + e2e tests, and verified `test_detection_and_api.py` passes `4/4` even when `YOLO_MODEL_PATH` is set to a dummy path).
- The 3 skipped tests are `TestYOLORealModelIntegration` because `models/fire_smoke_yolov8n.pt` is not present locally.

**What changed in backend test files (and backend files):**
- `backend/tests/asgi_helper.py`: Updated `receive()` to wait on an `anyio.Event` until `send()` receives the final `http.response.body` (`more_body=False`) before sending `http.disconnect`.
- `backend/tests/test_detection_and_api.py`: Saved/cleared `config.YOLO_MODEL_PATH = ""` and called `detection_service.reset_yolo_model_cache()` in `setUp()` and restored in `tearDown()`. Added `test_detect_webp_upload_and_media_serving` (asserts `image/webp` content-type and WEBP format).
- `backend/tests/test_image_pipeline.py`: Replaced the `.webp` rejection assertion with `.gif`, added a `.webp` extension-mismatch test, and added `test_valid_webp_validation_and_saving`.
- Also added WebP support in `backend/config.py` and `backend/services/image_service.py`, plus `mimetypes.add_type("image/webp", ".webp")` in `backend/app.py`.

**`/detect` multipart fields & response JSON:**
- Fields: required `file` (`.jpg`, `.jpeg`, `.png`, `.webp`, max 10 MB); optional `location`, `latitude`, `longitude`, `timestamp`, `notes`.
- Live response JSON (ran with `heuristic_spectral_fallback` because weights are absent):
  ```json
  {
    "detected": true,
    "label": "open_fire",
    "confidence": 0.803,
    "risk_level": "high",
    "original_image_url": "http://127.0.0.1:8000/media/uploads/20261227T114632Z_2134febd0764.jpg",
    "annotated_image_url": "http://127.0.0.1:8000/media/outputs/20261227T114632Z_651134cab8b3_annotated.jpg",
    "detections": [
      { "class": "open_fire", "confidence": 0.803, "bbox": [21, 340, 1471, 927] },
      { "class": "smoke_plume", "confidence": 0.722, "bbox": [0, 0, 1669, 927] }
    ],
    "detector_backend": "heuristic_spectral_fallback",
    "incident_id": "INC-20261227-C69058",
    "hotspot_id": "HS-01",
    "deduplicated": false,
    "preprocessed_size": [640, 640]
  }
  ```

**Current YOLO config & class mapping in code:**
- `YOLO_MODEL_PATH`: `""` by default (env var `YOLO_MODEL_PATH`; expected local path `models/fire_smoke_yolov8n.pt`, `.pt` files gitignored)
- `YOLO_CLASS_MAPPING`: `{"fire": "open_fire", "smoke": "smoke_plume"}` (other classes pass through lowercased; missing names become `class_<id>`)
- `YOLO_CONFIDENCE_THRESHOLD`: `0.25`
- `YOLO_IOU_THRESHOLD`: `0.70`
- `WASTEWATCH_YOLO_INPUT_SIZE`: `640`
- `YOLO_DEVICE`: `None` (optional env var)

**Model availability proposal:** The repo has **no waste-burning-specific `best.pt`** (and `models/fire_smoke_yolov8n.pt` is not checked in). We propose using the generic fire/smoke model (`models/fire_smoke_yolov8n.pt`) for the demo once placed locally (never committed to git).

**Small review notes from your commit (`2e89ee1`):**
1. When `YOLO_MODEL_PATH` changes back to `""`, `_load_yolo_model()` returns `None` and status reports `loaded: False`, though the previous model object stays cached in `_YOLO_MODEL` until a new path loads or `reset_yolo_model_cache()` is called.
2. `config.YOLO_CONFIDENCE_THRESHOLD` and `YOLO_IOU_THRESHOLD` are parsed via `float(os.getenv(...))` at import time without error handling if an invalid string is set.
3. `YOLO_DEVICE` is passed directly to `model.predict()` without device-availability validation.
4. `test_yolo_detection.py` references `runs/detect/runs/detect/desktop_test/example_1.jpg` (doubled `runs/detect/` path; safely skipped when missing) and imports `anyio` (transitive dep, not listed directly in `requirements.txt`).
5. `test_real_model_loads_with_expected_classes_and_cache_reuse` asserts exact ID order `{0: "smoke", 1: "fire"}`, which couples it to that checkpoint's class ordering.
6. `get_yolo_model_status()` is great, though `/health` doesn't currently expose it.
7. `backend/requirements.txt` line `ultralytics>=8.3.0` is missing a trailing newline (minor).

---

## C) Message to Madiha (Hotspots & Interventions)

Hey Madiha — I did **not** edit any of your clustering, recommendation, or intervention files. Here's how incidents flow into your module and the real outputs captured from the running server on `feature/shambhavi-backend`:

**How incidents feed hotspots:**
- When `POST /detect` finds at least one detection **and** receives valid `latitude`/`longitude` (and isn't deduplicated within 50 m / 300 s for the same `image_hash`), it inserts a row into `incidents` and calls `recompute_hotspots_in_db(conn)`.
- `recompute_hotspots_in_db` loads all incidents with valid coordinates, runs `cluster_incidents` (default radius `650.0` m), preserves `HS-xx` IDs via `_assign_stable_hotspot_ids`, updates `incidents.hotspot_id`, replaces the `hotspots` table, and calls `sync_hotspot_interventions(conn, hotspots)`.

**Actual live `GET /hotspots` output:**
```json
[
  {
    "id": "HS-01",
    "name": "Attur Lake North Bund",
    "zone": "Detected Field Zone",
    "latitude": 13.1022,
    "longitude": 77.5694,
    "radius_meters": 650.0,
    "incident_count": 2,
    "avg_confidence": 0.803,
    "severity_score": 0.8976,
    "frequency_score": 0.4,
    "risk_level": "high",
    "risk_category": "High",
    "dominant_type": "open_fire",
    "trend": "+16%",
    "description": "2 waste-burning incident(s) within 650m radius; dominant type: open fire.",
    "recommendation": "Immediate intervention required: 2 recurring incidents detected (active open-fire ignitions, severity 0.90). Deploy rapid-response suppression team, establish evening/night patrol perimeter, and enforce strict anti-dumping penalties.",
    "last_detected": "2026-12-27T11:46:32.559134+00:00",
    "updated_at": "2026-12-27T11:46:33.008897+00:00",
    "linked_interventions": 1
  },
  {
    "id": "HS-02",
    "name": "Kogilu Cross",
    "zone": "Detected Field Zone",
    "latitude": 13.13,
    "longitude": 77.61,
    "radius_meters": 650.0,
    "incident_count": 1,
    "avg_confidence": 0.803,
    "severity_score": 0.8976,
    "frequency_score": 0.2,
    "risk_level": "moderate",
    "risk_category": "Moderate",
    "dominant_type": "open_fire",
    "trend": "0%",
    "description": "1 waste-burning incident(s) within 650m radius; dominant type: open fire.",
    "recommendation": "Conduct municipal field inspection for active open-fire ignitions (severity 0.90). Verify local waste pickup schedules and engage nearby commercial or residential units.",
    "last_detected": "2026-12-27T11:46:32.982898+00:00",
    "updated_at": "2026-12-27T11:46:33.008897+00:00",
    "linked_interventions": 1
  }
]
```

**Actual live `GET /interventions` output (before `PATCH` on `INT-001`):**
```json
[
  {
    "id": "INT-001",
    "title": "Immediate Intervention for High-Risk Recurring Hotspot",
    "hotspot_id": "HS-01",
    "hotspot_name": "Attur Lake North Bund",
    "incident_id": null,
    "priority": "high",
    "status": "pending",
    "assigned_unit": "Ward Sanitation & Inspection Team",
    "due_date": "2026-12-30",
    "recommendation": "Immediate intervention required: 2 recurring incidents detected (active open-fire ignitions, severity 0.90). Deploy rapid-response suppression team, establish evening/night patrol perimeter, and enforce strict anti-dumping penalties.",
    "estimated_impact": "Targets rapid containment of recurring high-severity ignitions within 48 hours.",
    "updated_at": "2026-12-27T11:46:33.008897+00:00"
  },
  {
    "id": "INT-002",
    "title": "Municipal Field Inspection & Waste Audit",
    "hotspot_id": "HS-02",
    "hotspot_name": "Kogilu Cross",
    "incident_id": null,
    "priority": "moderate",
    "status": "pending",
    "assigned_unit": "Ward Sanitation & Inspection Team",
    "due_date": "2026-12-30",
    "recommendation": "Conduct municipal field inspection for active open-fire ignitions (severity 0.90). Verify local waste pickup schedules and engage nearby commercial or residential units.",
    "estimated_impact": "Addresses localized combustion before repeat incidents develop.",
    "updated_at": "2026-12-27T11:46:33.008897+00:00"
  }
]
```

**Issues found in your module (for your next PR):**
1. **Bug reproduced live — `assigned_unit` and `due_date` stay stale on escalation (`backend/services/interventions.py:56-79`):** When `HS-01` escalated from `moderate` (1 incident) to `high` recurring (2 incidents), `INT-001`'s `title`, `priority` (`"high"`), and `recommendation` updated, **but `assigned_unit` stayed `"Ward Sanitation & Inspection Team"` and `due_date` stayed `"2026-12-30"` (3 days out)** instead of `"Rapid Response Fire & Municipal Enforcement Unit"` and 1 day out.
2. **Tautology in `is_recurring` (`backend/services/clustering.py:198`):** `is_recurring = count >= 2 and (len(distinct_days) >= 2 or count >= 2)` always evaluates to `count >= 2` (so two events seconds apart are treated identically to multi-day recurrence).
3. **`GET /hotspots?radius_meters=...` mutates the DB (`backend/routes/hotspots.py:27-28`):** Passing `radius_meters` permanently overwrites stored `hotspots`, `incidents.hotspot_id`, and `interventions` on a GET request.
4. **Orphaned interventions:** `sync_hotspot_interventions` never cleans up or archives interventions whose `hotspot_id` disappeared after re-clustering at a different radius.
5. **`payload.notes` ignored on `PATCH /interventions/{id}`:** `InterventionUpdate` accepts `notes`, but `update_intervention_status` ignores it and the `interventions` table has no `notes` column.
6. **`priority=low` query mismatch (`backend/services/interventions.py:124`):** `list_interventions` matches `LOWER(priority) = ?` exactly, so `?priority=low` won't match `"normal"` (unlike `GET /hotspots` and `GET /incidents`, which map `low` → `('low', 'normal')`).
