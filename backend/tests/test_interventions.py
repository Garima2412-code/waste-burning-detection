"""Tests for intervention status tracking and persistence (Part 3)."""

import tempfile
import unittest
from pathlib import Path

from backend import config
from backend.database import db_session, init_db
from backend.services.hotspot_sync import recompute_hotspots_in_db
from backend.services.interventions import (
    list_interventions,
    update_intervention_status,
    validate_status,
)


class TestInterventions(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._orig_db = config.DB_PATH
        config.DB_PATH = Path(self._tmp.name) / "test.db"
        init_db()

    def tearDown(self):
        config.DB_PATH = self._orig_db
        self._tmp.cleanup()

    def test_all_three_statuses_and_persistence(self):
        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO incidents (
                    id, title, location, zone, latitude, longitude, timestamp,
                    detection_type, confidence, risk_level, status, created_at
                ) VALUES (
                    'INC-T1', 'Test Fire', 'Attur Lake', 'Ward 03',
                    13.1014, 77.5688, '2026-12-25T10:00:00+00:00',
                    'open_fire', 0.92, 'high', 'active', '2026-12-25T10:00:00+00:00'
                )
                """
            )
            recompute_hotspots_in_db(conn)
            items = list_interventions(conn)
            self.assertEqual(len(items), 1)
            iv_id = items[0]["id"]
            self.assertEqual(items[0]["status"], "pending")

            for target_status in ("in_progress", "completed", "pending"):
                updated = update_intervention_status(conn, iv_id, target_status)
                self.assertIsNotNone(updated)
                self.assertEqual(updated["status"], target_status)

        # Verify persisted across sessions
        with db_session() as conn:
            reloaded = list_interventions(conn, status="pending")
            self.assertEqual(len(reloaded), 1)
            self.assertEqual(reloaded[0]["id"], iv_id)

            # Mark completed, then add a newer distant incident; HS-01 and its completed intervention must stay linked
            update_intervention_status(conn, iv_id, "completed")
            conn.execute(
                """
                INSERT INTO incidents (
                    id, title, location, zone, latitude, longitude, timestamp,
                    detection_type, confidence, risk_level, status, created_at
                ) VALUES (
                    'INC-T2', 'Newer Distant Fire', 'Kogilu Cross', 'Ward 05',
                    13.1400, 77.6300, '2026-12-25T15:00:00+00:00',
                    'open_fire', 0.95, 'high', 'active', '2026-12-25T15:00:00+00:00'
                )
                """
            )
            recompute_hotspots_in_db(conn)
            all_iv = list_interventions(conn)
            self.assertEqual(len(all_iv), 2)
            by_id = {item["id"]: item for item in all_iv}
            self.assertEqual(by_id[iv_id]["status"], "completed")
            self.assertEqual(by_id[iv_id]["hotspot_id"], "HS-01")
            other_iv = [item for item in all_iv if item["id"] != iv_id][0]
            self.assertEqual(other_iv["hotspot_id"], "HS-02")

    def test_invalid_status_rejected(self):
        with self.assertRaises(ValueError):
            validate_status("archived")


if __name__ == "__main__":
    unittest.main()
