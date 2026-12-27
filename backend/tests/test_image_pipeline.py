"""Tests for image upload validation, preprocessing, and safe storage (Parts 4, 5, 6)."""

import io
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from backend.services.image_service import (
    ImageValidationError,
    preprocess_for_yolo,
    save_annotated_image,
    save_original_image,
    validate_uploaded_image,
)


def _make_image_bytes(fmt: str, size=(320, 240), mode="RGB", color=(200, 100, 50)) -> bytes:
    buf = io.BytesIO()
    img = Image.new(mode, size, color)
    img.save(buf, format=fmt)
    return buf.getvalue()


class TestImagePipeline(unittest.TestCase):
    def test_valid_jpeg_and_png_validation(self):
        jpg_bytes = _make_image_bytes("JPEG")
        img_j, ext_j, hash_j = validate_uploaded_image(
            filename="field.JPG", content_type="image/jpeg", data=jpg_bytes
        )
        self.assertEqual(ext_j, ".jpg")
        self.assertEqual(img_j.size, (320, 240))
        self.assertEqual(len(hash_j), 64)

        png_bytes = _make_image_bytes("PNG", mode="RGBA", color=(255, 120, 40, 255))
        img_p, ext_p, _ = validate_uploaded_image(
            filename="capture.png", content_type="image/png", data=png_bytes
        )
        self.assertEqual(ext_p, ".png")
        self.assertEqual(img_p.mode, "RGBA")

    def test_valid_webp_validation_and_saving(self):
        webp_bytes = _make_image_bytes("WEBP")
        img_w, ext_w, hash_w = validate_uploaded_image(
            filename="capture.WEBP", content_type="image/webp", data=webp_bytes
        )
        self.assertEqual(ext_w, ".webp")
        self.assertEqual(img_w.size, (320, 240))
        self.assertEqual(len(hash_w), 64)

        webp_rgba_bytes = _make_image_bytes("WEBP", mode="RGBA", color=(255, 120, 40, 200))
        img_rgba, ext_rgba, _ = validate_uploaded_image(
            filename="capture_rgba.webp", content_type="image/webp", data=webp_rgba_bytes
        )
        self.assertEqual(ext_rgba, ".webp")

        with tempfile.TemporaryDirectory() as tmp:
            up_dir = Path(tmp) / "uploads"
            out_dir = Path(tmp) / "outputs"
            orig_path, orig_url = save_original_image(webp_bytes, ext_w, uploads_dir=up_dir)
            self.assertTrue(orig_path.exists())
            self.assertTrue(orig_url.endswith(".webp"))

            ann_path, ann_url = save_annotated_image(img_rgba, ext_rgba, outputs_dir=out_dir)
            self.assertTrue(ann_path.exists())
            self.assertTrue(ann_url.endswith("_annotated.webp"))
            with Image.open(ann_path) as saved:
                self.assertEqual(saved.format, "WEBP")
                self.assertEqual(saved.size, (320, 240))

    def test_invalid_uploads_rejected(self):
        # Empty file
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(filename="a.jpg", content_type="image/jpeg", data=b"")
        self.assertEqual(ctx.exception.status_code, 400)

        # Unsupported extension
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="a.gif", content_type="image/gif", data=_make_image_bytes("GIF")
            )
        self.assertEqual(ctx.exception.status_code, 415)

        # Mismatched extension (.webp containing PNG)
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="mismatch.webp", content_type="image/webp", data=_make_image_bytes("PNG")
            )
        self.assertEqual(ctx.exception.status_code, 400)

        # Unsupported MIME
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="a.jpg", content_type="text/plain", data=_make_image_bytes("JPEG")
            )
        self.assertEqual(ctx.exception.status_code, 415)

        # Corrupted content pretending to be .jpg
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="fake.jpg", content_type="image/jpeg", data=b"not an image"
            )
        self.assertEqual(ctx.exception.status_code, 400)

        # Mismatched extension (.jpg containing PNG)
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="mismatch.jpg", content_type="image/jpeg", data=_make_image_bytes("PNG")
            )
        self.assertEqual(ctx.exception.status_code, 400)

        # Oversized file
        with self.assertRaises(ImageValidationError) as ctx:
            validate_uploaded_image(
                filename="big.jpg",
                content_type="image/jpeg",
                data=_make_image_bytes("JPEG"),
                max_bytes=50,
            )
        self.assertEqual(ctx.exception.status_code, 413)

    def test_preprocessing_preserves_aspect_ratio_and_converts_to_rgb(self):
        rgba_wide = Image.new("RGBA", (800, 400), (10, 20, 30, 255))
        prep = preprocess_for_yolo(rgba_wide, target_size=640)
        self.assertEqual(prep.image.size, (640, 640))
        self.assertEqual(prep.image.mode, "RGB")
        # 800x400 scaled by 640/800 = 0.8 -> 640x320, centered vertically with pad_y = 160
        self.assertAlmostEqual(prep.scale, 0.8, places=4)
        self.assertEqual(prep.pad_x, 0)
        self.assertEqual(prep.pad_y, 160)

    def test_unique_non_overwriting_storage(self):
        with tempfile.TemporaryDirectory() as tmp:
            up_dir = Path(tmp) / "uploads"
            out_dir = Path(tmp) / "outputs"
            jpg_bytes = _make_image_bytes("JPEG")
            p1, url1 = save_original_image(jpg_bytes, ".jpg", uploads_dir=up_dir)
            p2, url2 = save_original_image(jpg_bytes, ".jpg", uploads_dir=up_dir)
            self.assertNotEqual(p1, p2)
            self.assertNotEqual(url1, url2)
            self.assertTrue(p1.exists() and p2.exists())

            img = Image.new("RGB", (100, 100), (255, 0, 0))
            a1, a_url1 = save_annotated_image(img, ".jpg", outputs_dir=out_dir)
            self.assertTrue(a1.exists())
            self.assertTrue(a_url1.startswith("/media/outputs/"))


if __name__ == "__main__":
    unittest.main()
