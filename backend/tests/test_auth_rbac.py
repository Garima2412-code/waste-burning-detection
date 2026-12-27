"""Comprehensive authentication, RBAC, password hashing, JWT, and schema tests."""

from __future__ import annotations

import io
import json
import sqlite3
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from PIL import Image, ImageDraw

from backend import config
from backend.app import create_app
from backend.database import db_session, init_db
from backend.services import auth_service, detection_service
from backend.tests.asgi_helper import asgi_request, build_multipart_body


def _make_fire_jpeg() -> bytes:
    img = Image.new("RGB", (640, 480), (40, 60, 45))
    draw = ImageDraw.Draw(img)
    draw.rectangle([180, 120, 420, 340], fill=(245, 130, 25))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92)
    return buf.getvalue()


class TestAuthAndRBAC(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        base = Path(self._tmp.name)
        self._orig_storage = config.STORAGE_DIR
        self._orig_media = config.MEDIA_DIR
        self._orig_uploads = config.UPLOADS_DIR
        self._orig_outputs = config.OUTPUTS_DIR
        self._orig_db = config.DB_PATH
        self._orig_model_path = config.YOLO_MODEL_PATH
        self._orig_expire = config.JWT_EXPIRE_MINUTES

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
            self.admin = auth_service.create_user(
                conn,
                name="Primary Admin",
                email="admin@wastewatch.test",
                password="AdminPassword123",
                role="admin",
                allow_admin=True,
            )

    def tearDown(self) -> None:
        config.STORAGE_DIR = self._orig_storage
        config.MEDIA_DIR = self._orig_media
        config.UPLOADS_DIR = self._orig_uploads
        config.OUTPUTS_DIR = self._orig_outputs
        config.DB_PATH = self._orig_db
        config.YOLO_MODEL_PATH = self._orig_model_path
        config.JWT_EXPIRE_MINUTES = self._orig_expire
        detection_service.reset_yolo_model_cache()
        self._tmp.cleanup()

    def _login(self, email: str, password: str) -> tuple[int, dict]:
        status, _, body = asgi_request(
            self.app,
            "POST",
            "/auth/login",
            json_body={"email": email, "password": password},
        )
        return status, json.loads(body)

    def _bearer(self, token: str) -> dict[str, str]:
        return {"authorization": f"Bearer {token}"}

    def test_unauthenticated_requests_return_401(self) -> None:
        protected = [
            ("GET", "/auth/me"),
            ("GET", "/dashboard/stats"),
            ("GET", "/incidents"),
            ("GET", "/hotspots"),
            ("GET", "/interventions"),
            ("GET", "/admin/users"),
            ("POST", "/detect"),
            ("POST", "/incidents"),
            ("POST", "/interventions"),
            ("PATCH", "/interventions/INT-001"),
            ("POST", "/auth/logout"),
        ]
        for method, path in protected:
            status, _, _ = asgi_request(self.app, method, path)
            self.assertEqual(status, 401, f"Expected 401 for {method} {path}, got {status}")

        # Health endpoint stays publicly reachable
        h_status, _, _ = asgi_request(self.app, "GET", "/health")
        self.assertEqual(h_status, 200)

    def test_register_operator_and_officer_and_block_admin_self_registration(self) -> None:
        # Operator registration succeeds
        op_status, _, op_body = asgi_request(
            self.app,
            "POST",
            "/auth/register",
            json_body={
                "name": "Field Operator",
                "email": "operator@wastewatch.test",
                "password": "OperatorPass123",
                "role": "operator",
            },
        )
        self.assertEqual(op_status, 201)
        op_data = json.loads(op_body)
        self.assertEqual(op_data["user"]["role"], "operator")
        self.assertNotIn("hashed_password", op_data["user"])
        self.assertTrue(op_data["access_token"])

        # Officer registration succeeds
        off_status, _, off_body = asgi_request(
            self.app,
            "POST",
            "/auth/register",
            json_body={
                "name": "Municipal Officer",
                "email": "officer@wastewatch.test",
                "password": "OfficerPass123",
                "role": "officer",
            },
        )
        self.assertEqual(off_status, 201)
        off_data = json.loads(off_body)
        self.assertEqual(off_data["user"]["role"], "officer")

        # Duplicate email rejected
        dup_status, _, _ = asgi_request(
            self.app,
            "POST",
            "/auth/register",
            json_body={
                "name": "Duplicate Op",
                "email": "OPERATOR@wastewatch.test",
                "password": "OperatorPass123",
                "role": "operator",
            },
        )
        self.assertEqual(dup_status, 409)

        # Public registration cannot create admin role
        adm_status, _, _ = asgi_request(
            self.app,
            "POST",
            "/auth/register",
            json_body={
                "name": "Fake Admin",
                "email": "hacker@wastewatch.test",
                "password": "Password1234",
                "role": "admin",
            },
        )
        self.assertIn(adm_status, (403, 422))

        # Invalid password & email validation
        bad_pw, _, _ = asgi_request(
            self.app,
            "POST",
            "/auth/register",
            json_body={
                "name": "Short Pw",
                "email": "short@wastewatch.test",
                "password": "short",
                "role": "operator",
            },
        )
        self.assertIn(bad_pw, (400, 422))

        # Ensure passwords in SQLite are hashed, never plain text
        with db_session() as conn:
            row = conn.execute(
                "SELECT hashed_password FROM users WHERE email = ?",
                ("operator@wastewatch.test",),
            ).fetchone()
            self.assertNotEqual(row["hashed_password"], "OperatorPass123")
            self.assertTrue(row["hashed_password"].startswith("scrypt$"))

    def test_login_invalid_credentials_expired_token_and_inactive_rejection(self) -> None:
        # Invalid credentials rejected
        bad_status, _ = self._login("admin@wastewatch.test", "WrongPassword1")
        self.assertEqual(bad_status, 401)

        # Valid login works
        ok_status, ok_data = self._login("admin@wastewatch.test", "AdminPassword123")
        self.assertEqual(ok_status, 200)
        token = ok_data["access_token"]

        me_status, _, me_body = asgi_request(
            self.app, "GET", "/auth/me", headers=self._bearer(token)
        )
        self.assertEqual(me_status, 200)
        self.assertEqual(json.loads(me_body)["email"], "admin@wastewatch.test")

        # Expired token rejected with 401
        config.JWT_EXPIRE_MINUTES = -1
        expired_token, _ = auth_service.create_access_token(self.admin)
        config.JWT_EXPIRE_MINUTES = 480
        exp_status, _, _ = asgi_request(
            self.app, "GET", "/auth/me", headers=self._bearer(expired_token)
        )
        self.assertEqual(exp_status, 401)

        # Tampered token rejected with 401
        tampered = token[:-3] + ("AAA" if not token.endswith("AAA") else "BBB")
        tamp_status, _, _ = asgi_request(
            self.app, "GET", "/auth/me", headers=self._bearer(tampered)
        )
        self.assertEqual(tamp_status, 401)

        # Inactive user cannot log in or use existing token
        with db_session() as conn:
            op = auth_service.create_user(
                conn,
                name="Inactive Op",
                email="inactive@wastewatch.test",
                password="Password123",
                role="operator",
                is_active=True,
            )
            op_token, _ = auth_service.create_access_token(op)
            auth_service.update_user_admin(
                conn,
                target_user_id=op["id"],
                acting_admin_id=self.admin["id"],
                is_active=False,
            )
        inact_login, _ = self._login("inactive@wastewatch.test", "Password123")
        self.assertEqual(inact_login, 403)
        inact_me, _, _ = asgi_request(
            self.app, "GET", "/auth/me", headers=self._bearer(op_token)
        )
        self.assertEqual(inact_me, 401)

    def test_role_based_access_control_end_to_end(self) -> None:
        with db_session() as conn:
            op = auth_service.create_user(
                conn,
                name="Garima Operator",
                email="op@wastewatch.test",
                password="Password123",
                role="operator",
            )
            officer = auth_service.create_user(
                conn,
                name="Ravi Officer",
                email="officer@wastewatch.test",
                password="Password123",
                role="officer",
            )

        _, admin_data = self._login("admin@wastewatch.test", "AdminPassword123")
        _, op_data = self._login("op@wastewatch.test", "Password123")
        _, off_data = self._login("officer@wastewatch.test", "Password123")
        admin_hdr = self._bearer(admin_data["access_token"])
        op_hdr = self._bearer(op_data["access_token"])
        off_hdr = self._bearer(off_data["access_token"])

        # Operator can upload image & create incident linked to their account
        body, ctype = build_multipart_body(
            fields={
                "location": "Attur Lake West Bund",
                "latitude": "13.1014",
                "longitude": "77.5688",
                "notes": "Operator report",
            },
            file_field="file",
            filename="fire.jpg",
            file_bytes=_make_fire_jpeg(),
            file_mime="image/jpeg",
        )
        det_status, _, det_body = asgi_request(
            self.app,
            "POST",
            "/detect",
            headers={**op_hdr, "content-type": ctype},
            raw_body=body,
        )
        self.assertEqual(det_status, 200)
        det_json = json.loads(det_body)
        self.assertTrue(det_json["detected"])
        inc_id = det_json["incident_id"]
        hs_id = det_json["hotspot_id"]
        self.assertIsNotNone(inc_id)
        self.assertIsNotNone(hs_id)

        # Operator owns the incident & sees it via ?mine=true
        mine_status, _, mine_body = asgi_request(
            self.app, "GET", "/incidents", query={"mine": "true"}, headers=op_hdr
        )
        self.assertEqual(mine_status, 200)
        mine_items = json.loads(mine_body)
        self.assertEqual(len(mine_items), 1)
        self.assertEqual(mine_items[0]["owner_id"], op["id"])

        # Operator CANNOT access admin or intervention endpoints
        for method, path in [
            ("GET", "/admin/users"),
            ("POST", "/admin/users"),
            ("GET", "/interventions"),
            ("POST", "/interventions"),
            ("PATCH", "/interventions/INT-001"),
            ("GET", "/interventions/INT-001/history"),
        ]:
            s, _, _ = asgi_request(self.app, method, path, headers=op_hdr)
            self.assertEqual(s, 403, f"Operator should get 403 on {method} {path}, got {s}")

        # Operator cannot recompute hotspots via custom radius_meters
        hs_mut, _, _ = asgi_request(
            self.app, "GET", "/hotspots", query={"radius_meters": "500"}, headers=op_hdr
        )
        self.assertEqual(hs_mut, 403)

        # Officer CANNOT access admin or operator upload endpoints
        for method, path in [
            ("GET", "/admin/users"),
            ("POST", "/admin/users"),
            ("POST", "/detect"),
            ("POST", "/incidents"),
        ]:
            s, _, _ = asgi_request(self.app, method, path, headers=off_hdr)
            self.assertEqual(s, 403, f"Officer should get 403 on {method} {path}, got {s}")

        # Officer CAN view incidents/hotspots, create/assign intervention, update status, and view history
        off_inc, _, _ = asgi_request(self.app, "GET", "/incidents", headers=off_hdr)
        self.assertEqual(off_inc, 200)
        off_hs, _, _ = asgi_request(self.app, "GET", "/hotspots", headers=off_hdr)
        self.assertEqual(off_hs, 200)

        create_iv_status, _, create_iv_body = asgi_request(
            self.app,
            "POST",
            "/interventions",
            headers=off_hdr,
            json_body={
                "title": "Deploy Water Tender to Attur Lake",
                "hotspot_id": hs_id,
                "incident_id": inc_id,
                "priority": "high",
                "assigned_unit": "Yelahanka Rapid Response",
                "assigned_officer_id": officer["id"],
                "recommendation": "Dispatch tanker and enforce evening watch.",
                "notes": "Initial dispatch logged.",
            },
        )
        self.assertEqual(create_iv_status, 201)
        created_iv = json.loads(create_iv_body)
        self.assertEqual(created_iv["assigned_officer_id"], officer["id"])
        self.assertEqual(created_iv["assigned_officer_name"], "Ravi Officer")

        for next_status in ("in_progress", "completed", "pending"):
            p_status, _, p_body = asgi_request(
                self.app,
                "PATCH",
                f"/interventions/{created_iv['id']}",
                headers=off_hdr,
                json_body={"status": next_status, "notes": f"Moved to {next_status}"},
            )
            self.assertEqual(p_status, 200)
            self.assertEqual(json.loads(p_body)["status"], next_status)

        hist_status, _, hist_body = asgi_request(
            self.app,
            "GET",
            f"/interventions/{created_iv['id']}/history",
            headers=off_hdr,
        )
        self.assertEqual(hist_status, 200)
        history = json.loads(hist_body)
        self.assertGreaterEqual(len(history), 4)

        # Admin CAN list, create, update role, and deactivate users (and sees total_users in stats)
        adm_users_status, _, adm_users_body = asgi_request(
            self.app, "GET", "/admin/users", headers=admin_hdr
        )
        self.assertEqual(adm_users_status, 200)
        self.assertEqual(len(json.loads(adm_users_body)), 3)

        adm_create_status, _, adm_create_body = asgi_request(
            self.app,
            "POST",
            "/admin/users",
            headers=admin_hdr,
            json_body={
                "name": "New Officer",
                "email": "new.officer@wastewatch.test",
                "password": "Password123",
                "role": "officer",
            },
        )
        self.assertEqual(adm_create_status, 201)
        new_uid = json.loads(adm_create_body)["id"]

        adm_patch_status, _, adm_patch_body = asgi_request(
            self.app,
            "PATCH",
            f"/admin/users/{new_uid}",
            headers=admin_hdr,
            json_body={"role": "operator", "is_active": False},
        )
        self.assertEqual(adm_patch_status, 200)
        patched_user = json.loads(adm_patch_body)
        self.assertEqual(patched_user["role"], "operator")
        self.assertFalse(patched_user["is_active"])

        # Admin cannot deactivate themselves
        self_lock, _, _ = asgi_request(
            self.app,
            "PATCH",
            f"/admin/users/{self.admin['id']}",
            headers=admin_hdr,
            json_body={"is_active": False},
        )
        self.assertEqual(self_lock, 400)

        # Admin dashboard stats include total_users
        adm_stats_status, _, adm_stats_body = asgi_request(
            self.app, "GET", "/dashboard/stats", headers=admin_hdr
        )
        self.assertEqual(adm_stats_status, 200)
        adm_stats = json.loads(adm_stats_body)
        self.assertEqual(adm_stats["total_users"], 4)
        self.assertEqual(adm_stats["active_users"], 3)

        # Logout succeeds for authenticated users
        lo_status, _, _ = asgi_request(self.app, "POST", "/auth/logout", headers=op_hdr)
        self.assertEqual(lo_status, 200)

    def test_safe_migration_preserves_existing_records(self) -> None:
        legacy_db = Path(self._tmp.name) / "legacy.db"
        conn = sqlite3.connect(str(legacy_db))
        conn.executescript(
            """
            CREATE TABLE incidents (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                location TEXT DEFAULT '',
                zone TEXT DEFAULT '',
                latitude REAL,
                longitude REAL,
                timestamp TEXT NOT NULL,
                detection_type TEXT NOT NULL,
                confidence REAL NOT NULL,
                risk_level TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                hotspot_id TEXT,
                reported_by TEXT DEFAULT 'Legacy',
                notes TEXT DEFAULT '',
                image_url TEXT,
                annotated_image_url TEXT,
                image_hash TEXT,
                created_at TEXT NOT NULL
            );
            INSERT INTO incidents VALUES (
                'INC-LEGACY-1', 'Existing Fire', 'Attur Lake', 'Ward 03',
                13.10, 77.57, '2026-12-01T10:00:00+00:00', 'open_fire',
                0.9, 'high', 'active', 'HS-01', 'Legacy', '', NULL, NULL, NULL,
                '2026-12-01T10:00:00+00:00'
            );
            """
        )
        conn.commit()
        conn.close()

        init_db(legacy_db)

        migrated = sqlite3.connect(str(legacy_db))
        migrated.row_factory = sqlite3.Row
        tables = {
            r["name"]
            for r in migrated.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        self.assertIn("users", tables)
        self.assertIn("intervention_history", tables)
        inc_cols = {r["name"] for r in migrated.execute("PRAGMA table_info(incidents)").fetchall()}
        self.assertIn("owner_id", inc_cols)
        rows = migrated.execute("SELECT * FROM incidents").fetchall()
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["id"], "INC-LEGACY-1")
        migrated.close()


if __name__ == "__main__":
    unittest.main()
