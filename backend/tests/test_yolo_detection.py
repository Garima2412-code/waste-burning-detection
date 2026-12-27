"""Focused deterministic and integration tests for YOLO object detection integration."""

from __future__ import annotations

import io
import tempfile
import unittest
from pathlib import Path
from typing import Any, Dict, List

import anyio
import httpx
import numpy as np
from PIL import Image

from backend import config
from backend.app import create_app
from backend.database import db_session, init_db
from backend.services import detection_service
from backend.services.auth_service import create_access_token, create_user
from backend.services.image_service import preprocess_for_yolo

REPO_ROOT = Path(__file__).resolve().parents[2]
REAL_MODEL_PATH = REPO_ROOT / "models" / "fire_smoke_yolov8n.pt"
ANNOTATED_EXAMPLE_PATH = (
    REPO_ROOT / "runs" / "detect" / "runs" / "detect" / "desktop_test" / "example_1.jpg"
)


class _FakeBox:
    """Minimal Ultralytics-compatible Box stub for deterministic tests."""

    def __init__(self, cls_id: int, conf: float, xyxy: List[float]) -> None:
        self.cls = np.array([cls_id], dtype=np.float32)
        self.conf = np.array([conf], dtype=np.float32)
        self.xyxy = np.array([xyxy], dtype=np.float32)


class _FakeResult:
    def __init__(self, boxes: List[_FakeBox], names: Any) -> None:
        self.boxes = boxes
        self.names = names


class _FakeYOLO:
    """Deterministic stub mimicking ultralytics.YOLO.predict signature and outputs."""

    def __init__(self, boxes: List[_FakeBox], names: Any = None) -> None:
        self.names = names if names is not None else {0: "smoke", 1: "fire"}
        self._boxes = boxes
        self.last_predict_kwargs: Dict[str, Any] = {}

    def predict(self, source: Any, **kwargs: Any) -> List[_FakeResult]:
        self.last_predict_kwargs = dict(kwargs)
        conf = float(kwargs.get("conf", 0.25))
        filtered = [b for b in self._boxes if float(b.conf[0]) >= conf]
        return [_FakeResult(boxes=filtered, names=self.names)]


class _UnfilteredFakeYOLO(_FakeYOLO):
    """Stub returning all boxes regardless of conf arg to verify defensive filtering."""

    def predict(self, source: Any, **kwargs: Any) -> List[_FakeResult]:
        self.last_predict_kwargs = dict(kwargs)
        return [_FakeResult(boxes=list(self._boxes), names=self.names)]


def _make_jpeg_bytes(size=(640, 480), color=(30, 110, 50)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="JPEG", quality=95)
    return buf.getvalue()


class TestYOLODetectionUnit(unittest.TestCase):
    def setUp(self) -> None:
        self._orig_model_path = config.YOLO_MODEL_PATH
        self._orig_conf = config.YOLO_CONFIDENCE_THRESHOLD
        self._orig_iou = config.YOLO_IOU_THRESHOLD
        self._orig_device = config.YOLO_DEVICE
        detection_service.reset_yolo_model_cache()

    def tearDown(self) -> None:
        config.YOLO_MODEL_PATH = self._orig_model_path
        config.YOLO_CONFIDENCE_THRESHOLD = self._orig_conf
        config.YOLO_IOU_THRESHOLD = self._orig_iou
        config.YOLO_DEVICE = self._orig_device
        detection_service.reset_yolo_model_cache()

    def test_class_mapping_dict_and_list_and_fallback(self) -> None:
        names_dict = {0: "smoke", 1: "FIRE", 2: "Waste_Pile_Burning"}
        self.assertEqual(detection_service._map_yolo_class_name(0, names_dict), "smoke_plume")
        self.assertEqual(detection_service._map_yolo_class_name(1, names_dict), "open_fire")
        self.assertEqual(detection_service._map_yolo_class_name(2, names_dict), "waste_pile_burning")
        self.assertEqual(detection_service._map_yolo_class_name(9, names_dict), "class_9")

        names_list = ["Smoke", "Fire"]
        self.assertEqual(detection_service._map_yolo_class_name(0, names_list), "smoke_plume")
        self.assertEqual(detection_service._map_yolo_class_name(1, names_list), "open_fire")
        self.assertEqual(detection_service._map_yolo_class_name(5, names_list), "class_5")

    def test_fire_detection_formatting_and_risk_compatibility(self) -> None:
        img = Image.new("RGB", (800, 600), (20, 20, 20))
        prep = preprocess_for_yolo(img, target_size=640)
        fake = _FakeYOLO([_FakeBox(cls_id=1, conf=0.8842, xyxy=[160.0, 200.0, 480.0, 440.0])])

        detections, backend = detection_service.run_model_inference(
            prep, confidence_threshold=0.25, iou_threshold=0.7, model=fake
        )
        self.assertEqual(backend, "yolo")
        self.assertEqual(fake.last_predict_kwargs["imgsz"], 640)
        self.assertEqual(fake.last_predict_kwargs["conf"], 0.25)
        self.assertEqual(fake.last_predict_kwargs["iou"], 0.7)
        self.assertFalse(fake.last_predict_kwargs["verbose"])

        self.assertEqual(len(detections), 1)
        det = detections[0]
        self.assertEqual(det["class"], "open_fire")
        self.assertEqual(det["confidence"], 0.884)
        # 800x600 -> scale=0.8, pad_x=0, pad_y=80
        self.assertEqual(det["bbox"], [200, 150, 600, 450])

        annotated = detection_service.annotate_image(img, detections)
        self.assertEqual(annotated.size, img.size)
        self.assertEqual(detection_service.determine_risk_level(detections), "high")

        response = detection_service.format_detection_response(
            detections=detections,
            original_image_url="/media/uploads/sample.jpg",
            annotated_image_url="/media/outputs/sample_annotated.jpg",
            prep=prep,
            detector_backend=backend,
        )
        self.assertTrue(response["detected"])
        self.assertEqual(response["label"], "open_fire")
        self.assertEqual(response["confidence"], 0.884)
        self.assertEqual(response["risk_level"], "high")
        self.assertEqual(response["detector_backend"], "yolo")

    def test_smoke_detection_and_sorting_by_confidence(self) -> None:
        img = Image.new("RGB", (640, 640), (100, 100, 100))
        prep = preprocess_for_yolo(img, target_size=640)
        fake = _FakeYOLO(
            [
                _FakeBox(cls_id=1, conf=0.55, xyxy=[10.0, 20.0, 100.0, 120.0]),
                _FakeBox(cls_id=0, conf=0.79, xyxy=[200.0, 100.0, 400.0, 350.0]),
            ]
        )

        detections, backend = detection_service.run_model_inference(prep, model=fake)
        self.assertEqual(backend, "yolo")
        self.assertEqual([d["class"] for d in detections], ["smoke_plume", "open_fire"])
        self.assertEqual([d["confidence"] for d in detections], [0.79, 0.55])
        self.assertEqual(detection_service.determine_risk_level(detections), "moderate")

    def test_no_detection_result(self) -> None:
        img = Image.new("RGB", (640, 480), (30, 110, 50))
        prep = preprocess_for_yolo(img, target_size=640)
        fake = _FakeYOLO([])

        detections, backend = detection_service.run_model_inference(prep, model=fake)
        self.assertEqual(backend, "yolo")
        self.assertEqual(detections, [])

        response = detection_service.format_detection_response(
            detections=detections,
            original_image_url="/media/uploads/clean.jpg",
            annotated_image_url="/media/outputs/clean_annotated.jpg",
            prep=prep,
            detector_backend=backend,
        )
        self.assertFalse(response["detected"])
        self.assertEqual(response["label"], "no_burning_detected")
        self.assertEqual(response["confidence"], 0.0)
        self.assertEqual(response["risk_level"], "normal")
        self.assertEqual(response["detector_backend"], "yolo")

    def test_confidence_filtering_and_invalid_thresholds(self) -> None:
        img = Image.new("RGB", (640, 640), (0, 0, 0))
        prep = preprocess_for_yolo(img, target_size=640)
        fake = _UnfilteredFakeYOLO(
            [
                _FakeBox(cls_id=0, conf=0.249, xyxy=[10.0, 10.0, 80.0, 80.0]),
                _FakeBox(cls_id=0, conf=0.25, xyxy=[20.0, 20.0, 100.0, 100.0]),
                _FakeBox(cls_id=1, conf=0.60, xyxy=[100.0, 100.0, 250.0, 250.0]),
            ]
        )

        det_25, _ = detection_service.run_model_inference(
            prep, confidence_threshold=0.25, model=fake
        )
        self.assertEqual(len(det_25), 2)
        self.assertEqual([d["confidence"] for d in det_25], [0.6, 0.25])

        det_50, _ = detection_service.run_model_inference(
            prep, confidence_threshold=0.50, model=fake
        )
        self.assertEqual(len(det_50), 1)
        self.assertEqual(det_50[0]["class"], "open_fire")

        with self.assertRaises(ValueError):
            detection_service.run_model_inference(prep, confidence_threshold=1.5, model=fake)
        with self.assertRaises(ValueError):
            detection_service.run_model_inference(prep, confidence_threshold=-0.1, model=fake)
        with self.assertRaises(ValueError):
            detection_service.run_model_inference(prep, iou_threshold=0.0, model=fake)

    def test_bbox_conversion_landscape_portrait_upscale_and_padding_filter(self) -> None:
        # Landscape 800x400 -> scale=0.8, pad_x=0, pad_y=160
        prep_land = preprocess_for_yolo(Image.new("RGB", (800, 400)), target_size=640)
        self.assertEqual(
            detection_service._map_box_to_original([0.0, 160.0, 640.0, 480.0], prep_land),
            [0, 0, 800, 400],
        )
        # Reversed coordinates normalized cleanly
        self.assertEqual(
            detection_service._map_box_to_original([320.0, 400.0, 160.0, 240.0], prep_land),
            [200, 100, 400, 300],
        )

        # Portrait 400x800 -> scale=0.8, pad_x=160, pad_y=0
        prep_port = preprocess_for_yolo(Image.new("RGB", (400, 800)), target_size=640)
        self.assertEqual(
            detection_service._map_box_to_original([240.0, 80.0, 400.0, 560.0], prep_port),
            [100, 100, 300, 700],
        )

        # Small image upscaled 320x240 -> scale=2.0, pad_x=0, pad_y=80
        prep_small = preprocess_for_yolo(Image.new("RGB", (320, 240)), target_size=640)
        self.assertEqual(
            detection_service._map_box_to_original([200.0, 180.0, 400.0, 380.0], prep_small),
            [100, 50, 200, 150],
        )

        # Box strictly inside letterbox padding must be skipped instead of producing a sliver
        fake_pad_only = _FakeYOLO([_FakeBox(cls_id=1, conf=0.9, xyxy=[10.0, 0.0, 200.0, 100.0])])
        detections, backend = detection_service.run_model_inference(prep_land, model=fake_pad_only)
        self.assertEqual(backend, "yolo")
        self.assertEqual(detections, [])

    def test_missing_and_invalid_model_weights(self) -> None:
        missing_path = str(REPO_ROOT / "models" / "does_not_exist_test.pt")
        config.YOLO_MODEL_PATH = missing_path

        with self.assertRaises(FileNotFoundError):
            detection_service._load_yolo_model(strict=True)

        status = detection_service.get_yolo_model_status()
        self.assertTrue(status["configured"])
        self.assertFalse(status["loaded"])
        self.assertEqual(status["detector_backend"], "heuristic_spectral_fallback")
        self.assertIn("not found", status["error"].lower())

        # Non-strict mode falls back explicitly with diagnostic backend label
        prep = preprocess_for_yolo(Image.new("RGB", (640, 480), (30, 110, 50)))
        detections, backend = detection_service.run_model_inference(prep)
        self.assertEqual(backend, "heuristic_spectral_fallback")
        self.assertEqual(detections, [])

        # Directory path rejected
        with tempfile.TemporaryDirectory() as tmp:
            config.YOLO_MODEL_PATH = tmp
            with self.assertRaises(ValueError):
                detection_service._load_yolo_model(strict=True)

            # Corrupt non-weights file fails cleanly on load
            bad_file = Path(tmp) / "corrupt.pt"
            bad_file.write_bytes(b"not valid pytorch weights")
            config.YOLO_MODEL_PATH = str(bad_file)
            with self.assertRaises(RuntimeError):
                detection_service._load_yolo_model(strict=True)
            bad_status = detection_service.get_yolo_model_status()
            self.assertFalse(bad_status["loaded"])
            self.assertIn("Failed to load YOLO weights", bad_status["error"])


@unittest.skipUnless(REAL_MODEL_PATH.exists(), "models/fire_smoke_yolov8n.pt is not present locally")
class TestYOLORealModelIntegration(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        base = Path(self._tmp.name)

        self._orig_storage = config.STORAGE_DIR
        self._orig_media = config.MEDIA_DIR
        self._orig_uploads = config.UPLOADS_DIR
        self._orig_outputs = config.OUTPUTS_DIR
        self._orig_db = config.DB_PATH
        self._orig_model_path = config.YOLO_MODEL_PATH
        self._orig_conf = config.YOLO_CONFIDENCE_THRESHOLD

        config.STORAGE_DIR = base / "storage"
        config.MEDIA_DIR = config.STORAGE_DIR / "media"
        config.UPLOADS_DIR = config.MEDIA_DIR / "uploads"
        config.OUTPUTS_DIR = config.MEDIA_DIR / "outputs"
        config.DB_PATH = config.STORAGE_DIR / "test_yolo.db"
        config.YOLO_MODEL_PATH = str(REAL_MODEL_PATH)
        config.YOLO_CONFIDENCE_THRESHOLD = 0.25

        detection_service.reset_yolo_model_cache()
        init_db()
        self.app = create_app()
        with db_session() as conn:
            op = create_user(
                conn,
                name="YOLO Test Operator",
                email="yolo-op@wastewatch.test",
                password="Password123!",
                role="operator",
            )
        token, _ = create_access_token(op)
        self.auth_header = {"Authorization": f"Bearer {token}"}

    def tearDown(self) -> None:
        config.STORAGE_DIR = self._orig_storage
        config.MEDIA_DIR = self._orig_media
        config.UPLOADS_DIR = self._orig_uploads
        config.OUTPUTS_DIR = self._orig_outputs
        config.DB_PATH = self._orig_db
        config.YOLO_MODEL_PATH = self._orig_model_path
        config.YOLO_CONFIDENCE_THRESHOLD = self._orig_conf
        detection_service.reset_yolo_model_cache()
        self._tmp.cleanup()

    def test_real_model_loads_with_expected_classes_and_cache_reuse(self) -> None:
        model_1 = detection_service._load_yolo_model(strict=True)
        model_2 = detection_service._load_yolo_model(strict=True)
        self.assertIs(model_1, model_2)
        self.assertEqual(model_1.names, {0: "smoke", 1: "fire"})

        status = detection_service.get_yolo_model_status()
        self.assertTrue(status["loaded"])
        self.assertEqual(status["detector_backend"], "yolo")
        self.assertEqual(status["classes"], {0: "smoke", 1: "fire"})
        self.assertIsNone(status["error"])

    def test_detect_endpoint_clean_image_with_real_yolo(self) -> None:
        clean_bytes = _make_jpeg_bytes()

        async def _run() -> httpx.Response:
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app),
                base_url="http://testserver",
            ) as client:
                return await client.post(
                    "/detect",
                    headers=self.auth_header,
                    files={"file": ("clean.jpg", clean_bytes, "image/jpeg")},
                )

        resp = anyio.run(_run)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["detector_backend"], "yolo")
        self.assertFalse(data["detected"])
        self.assertEqual(data["label"], "no_burning_detected")
        self.assertEqual(data["detections"], [])
        self.assertIsNone(data["incident_id"])

    @unittest.skipUnless(ANNOTATED_EXAMPLE_PATH.exists(), "Local D-Fire example image not present")
    def test_detect_endpoint_pipeline_smoke_test_with_real_yolo(self) -> None:
        """Preliminary functional smoke test on an already-annotated example image.

        Verifies end-to-end /detect execution, class mapping, bounding-box bounds,
        annotation output, and media serving. NOT a model accuracy evaluation.
        """
        img_bytes = ANNOTATED_EXAMPLE_PATH.read_bytes()
        with Image.open(ANNOTATED_EXAMPLE_PATH) as im:
            orig_w, orig_h = im.size

        async def _run() -> tuple[httpx.Response, httpx.Response]:
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app),
                base_url="http://testserver",
            ) as client:
                det_resp = await client.post(
                    "/detect",
                    headers=self.auth_header,
                    files={"file": ("example_1.jpg", img_bytes, "image/jpeg")},
                    data={
                        "location": "Smoke Test Location",
                        "latitude": "13.1014",
                        "longitude": "77.5688",
                    },
                )
                ann_url = det_resp.json()["annotated_image_url"]
                ann_path = "/media/outputs/" + ann_url.split("/media/outputs/")[1]
                media_resp = await client.get(ann_path)
                return det_resp, media_resp

        det_resp, media_resp = anyio.run(_run)
        self.assertEqual(det_resp.status_code, 200)
        data = det_resp.json()
        self.assertEqual(data["detector_backend"], "yolo")
        self.assertTrue(data["detected"])
        self.assertGreater(len(data["detections"]), 0)
        for det in data["detections"]:
            self.assertIn(det["class"], {"open_fire", "smoke_plume"})
            self.assertGreaterEqual(det["confidence"], config.YOLO_CONFIDENCE_THRESHOLD)
            x1, y1, x2, y2 = det["bbox"]
            self.assertTrue(0 <= x1 < x2 <= orig_w)
            self.assertTrue(0 <= y1 < y2 <= orig_h)
        self.assertEqual(media_resp.status_code, 200)
        self.assertGreater(len(media_resp.content), 0)
        self.assertIsNotNone(data["incident_id"])
        self.assertIsNotNone(data["hotspot_id"])

        # Raising threshold above all predictions must yield no detections
        prep = preprocess_for_yolo(Image.open(ANNOTATED_EXAMPLE_PATH))
        high_thresh_dets, be = detection_service.run_model_inference(prep, confidence_threshold=0.99)
        self.assertEqual(be, "yolo")
        self.assertEqual(high_thresh_dets, [])


if __name__ == "__main__":
    unittest.main()
