"""End-to-end API, detection JSON, hotspot linking, and deduplication tests (Parts 7, 8, 9)."""

import io
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

from backend import config
from backend.app import create_app
from backend.database import db_session, init_db
from backend.services import detection_service
from backend.services.auth_service import create_access_token, create_user
from backend.tests.asgi_helper import asgi_request, build_multipart_body


def _make_fire_image_bytes(fmt: str = "JPEG") -> bytes:
    """Create a synthetic image containing a bright orange/red fire region for detection tests."""
    img = Image.new("RGB", (640, 480), (40, 60, 45))
    draw = ImageDraw.Draw(img)
    draw.rectangle([180, 120, 420, 340], fill=(245, 130, 25))
    buf = io.BytesIO()
    if fmt == "JPEG":
        img.save(buf, format="JPEG", quality=95)
    else:
        img.save(buf, format=fmt)
    return buf.getvalue()


def _make_clean_image_bytes() -> bytes:
    """Create a clean green/blue image with no fire or smoke."""
    img = Image.new("RGB", (640, 480), (30, 110, 50))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


class TestDetectionAndAPI(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        base = Path(self._tmp.name)
        self._orig_storage = config.STORAGE_DIR
        self._orig_media = config.MEDIA_DIR
        self._orig_uploads = config.UPLOADS_DIR
        self._orig_outputs = config.OUTPUTS_DIR
        self._orig_db = config.DB_PATH
        self._orig_model_path = config.YOLO_MODEL_PATH

        config.STORAGE_DIR = base / "storage"
        config.MEDIA_DIR = config.STORAGE_DIR / "media"
        config.UPLOADS_DIR = config.MEDIA_DIR / "uploads"
        config.OUTPUTS_DIR = config.MEDIA_DIR / "outputs"
        config.DB_PATH = config.STORAGE_DIR / "test.db"
        config.YOLO_MODEL_PATH = ""
        detection_service.reset_yolo_model_cache()
        init_db()
        self.app = create_app()
        with db_session() as conn:
            admin = create_user(
                conn,
                name="Test Admin",
                email="test-admin@wastewatch.local",
                password="Password123!",
                role="admin",
                allow_admin=True,
            )
        token, _ = create_access_token(admin)
        self.auth_header = {"authorization": f"Bearer {token}"}

    def tearDown(self):
        config.STORAGE_DIR = self._orig_storage
        config.MEDIA_DIR = self._orig_media
        config.UPLOADS_DIR = self._orig_uploads
        config.OUTPUTS_DIR = self._orig_outputs
        config.DB_PATH = self._orig_db
        config.YOLO_MODEL_PATH = self._orig_model_path
        detection_service.reset_yolo_model_cache()
        self._tmp.cleanup()

    def test_health_endpoint(self):
        status, _, body = asgi_request(self.app, "GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)["status"], "ok")

    def test_detect_fire_links_incident_hotspot_and_deduplicates(self):
        fire_bytes = _make_fire_image_bytes()
        body, ctype = build_multipart_body(
            fields={
                "location": "Attur Lake West Bund",
                "latitude": "13.1014",
                "longitude": "77.5688",
                "timestamp": "2026-12-25T18:00:00+00:00",
                "notes": "Test flame capture",
            },
            file_field="file",
            filename="fire_test.jpg",
            file_bytes=fire_bytes,
            file_mime="image/jpeg",
        )
        status, _, resp_bytes = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**self.auth_header, "content-type": ctype},
            raw_body=body,
        )
        self.assertEqual(status, 200)
        data = json.loads(resp_bytes)
        self.assertTrue(data["detected"])
        self.assertEqual(data["detector_backend"], "heuristic_spectral_fallback")
        self.assertIn(data["risk_level"], ("normal", "moderate", "high", "critical"))
        self.assertIn("/media/uploads/", data["original_image_url"])
        self.assertIn("/media/outputs/", data["annotated_image_url"])

        # Verify static media serving works
        orig_path = "/media/uploads/" + data["original_image_url"].split("/media/uploads/")[1]
        ann_path = "/media/outputs/" + data["annotated_image_url"].split("/media/outputs/")[1]
        m_status, _, m_bytes = asgi_request(self.app, "GET", orig_path)
        self.assertEqual(m_status, 200)
        self.assertGreater(len(m_bytes), 0)
        a_status, _, a_bytes = asgi_request(self.app, "GET", ann_path)
        self.assertEqual(a_status, 200)
        self.assertGreater(len(a_bytes), 0)
        self.assertGreater(len(data["detections"]), 0)
        first_det = data["detections"][0]
        self.assertIn("class", first_det)
        self.assertIn("confidence", first_det)
        self.assertEqual(len(first_det["bbox"]), 4)
        self.assertIsNotNone(data["incident_id"])
        self.assertIsNotNone(data["hotspot_id"])
        self.assertFalse(data["deduplicated"])

        # Re-submitting same image at same location within dedup window must not duplicate incident
        body2, ctype2 = build_multipart_body(
            fields={
                "location": "Attur Lake West Bund",
                "latitude": "13.1014",
                "longitude": "77.5688",
                "timestamp": "2026-12-25T18:01:00+00:00",
            },
            file_field="file",
            filename="fire_test.jpg",
            file_bytes=fire_bytes,
            file_mime="image/jpeg",
        )
        status2, _, resp_bytes2 = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**self.auth_header, "content-type": ctype2},
            raw_body=body2,
        )
        self.assertEqual(status2, 200)
        data2 = json.loads(resp_bytes2)
        self.assertTrue(data2["deduplicated"])
        self.assertEqual(data2["incident_id"], data["incident_id"])

        # Verify GET /incidents has 1 incident and GET /hotspots has 1 hotspot
        _, _, inc_body = asgi_request(self.app, "GET", "/incidents", headers=self.auth_header)
        incidents = json.loads(inc_body)
        self.assertEqual(len(incidents), 1)

        _, _, hs_body = asgi_request(self.app, "GET", "/hotspots", headers=self.auth_header)
        hotspots = json.loads(hs_body)
        self.assertEqual(len(hotspots), 1)
        self.assertEqual(hotspots[0]["incident_count"], 1)

        # Verify GET /interventions & PATCH /interventions/{id} & dashboard stats sync
        _, _, iv_body = asgi_request(self.app, "GET", "/interventions", headers=self.auth_header)
        interventions = json.loads(iv_body)
        self.assertEqual(len(interventions), 1)
        iv_id = interventions[0]["id"]

        p_status, _, p_body = asgi_request(
            self.app,
            "PATCH",
            f"/interventions/{iv_id}",
            headers=self.auth_header,
            json_body={"status": "in_progress"},
        )
        self.assertEqual(p_status, 200)
        self.assertEqual(json.loads(p_body)["status"], "in_progress")

        _, _, stats_body = asgi_request(self.app, "GET", "/dashboard/stats", headers=self.auth_header)
        stats = json.loads(stats_body)
        self.assertEqual(stats["total_incidents"], 1)
        self.assertEqual(stats["identified_hotspots"], 1)
        self.assertEqual(stats["in_progress_interventions"], 1)
        self.assertEqual(stats["pending_interventions"], 0)

    def test_clean_image_and_invalid_coordinates(self):
        clean_bytes = _make_clean_image_bytes()
        body, ctype = build_multipart_body(
            fields={},
            file_field="file",
            filename="clean.jpg",
            file_bytes=clean_bytes,
            file_mime="image/jpeg",
        )
        status, _, resp_bytes = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**self.auth_header, "content-type": ctype},
            raw_body=body,
        )
        self.assertEqual(status, 200)
        data = json.loads(resp_bytes)
        self.assertFalse(data["detected"])
        self.assertEqual(data["detections"], [])
        self.assertIsNone(data["incident_id"])

        # Invalid coordinate (latitude without longitude) returns 400
        bad_body, bad_ctype = build_multipart_body(
            fields={"latitude": "13.10"},
            file_field="file",
            filename="clean.jpg",
            file_bytes=clean_bytes,
            file_mime="image/jpeg",
        )
        bad_status, _, _ = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**self.auth_header, "content-type": bad_ctype},
            raw_body=bad_body,
        )
        self.assertEqual(bad_status, 400)

    def test_detect_webp_upload_and_media_serving(self):
        webp_bytes = _make_fire_image_bytes(fmt="WEBP")
        body, ctype = build_multipart_body(
            fields={
                "location": "WebP Field Capture",
                "latitude": "13.1020",
                "longitude": "77.5700",
            },
            file_field="file",
            filename="fire_test.webp",
            file_bytes=webp_bytes,
            file_mime="image/webp",
        )
        status, _, resp_bytes = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**self.auth_header, "content-type": ctype},
            raw_body=body,
        )
        self.assertEqual(status, 200)
        data = json.loads(resp_bytes)
        self.assertTrue(data["detected"])
        self.assertTrue(data["original_image_url"].endswith(".webp"))
        self.assertTrue(data["annotated_image_url"].endswith("_annotated.webp"))
        self.assertEqual(data["detector_backend"], "heuristic_spectral_fallback")
        self.assertIsNotNone(data["incident_id"])

        orig_path = "/media/uploads/" + data["original_image_url"].split("/media/uploads/")[1]
        ann_path = "/media/outputs/" + data["annotated_image_url"].split("/media/outputs/")[1]
        o_status, o_headers, o_bytes = asgi_request(self.app, "GET", orig_path)
        a_status, a_headers, a_bytes = asgi_request(self.app, "GET", ann_path)
        self.assertEqual(o_status, 200)
        self.assertEqual(o_headers.get("content-type"), "image/webp")
        self.assertGreater(len(o_bytes), 0)
        self.assertEqual(a_status, 200)
        self.assertEqual(a_headers.get("content-type"), "image/webp")
        self.assertGreater(len(a_bytes), 0)
        with Image.open(io.BytesIO(a_bytes)) as ann_img:
            self.assertEqual(ann_img.format, "WEBP")


if __name__ == "__main__":
    unittest.main()
