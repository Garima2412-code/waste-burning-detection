"""Tests for geographical clustering, frequency, severity, and risk classification (Part 1)."""

import math
import unittest

from backend.services.clustering import (
    classify_hotspot_risk,
    cluster_incidents,
    compute_incident_severity,
    haversine_meters,
    is_valid_coordinate,
)


class TestClustering(unittest.TestCase):
    def test_coordinate_validation(self):
        self.assertTrue(is_valid_coordinate(13.1007, 77.5963))
        self.assertFalse(is_valid_coordinate(None, 77.5963))
        self.assertFalse(is_valid_coordinate(13.1007, None))
        self.assertFalse(is_valid_coordinate(float("nan"), 77.5963))
        self.assertFalse(is_valid_coordinate(13.1007, float("inf")))
        self.assertFalse(is_valid_coordinate(95.0, 77.5))
        self.assertFalse(is_valid_coordinate(13.1, -181.0))
        self.assertFalse(is_valid_coordinate(True, 77.5))
        self.assertFalse(is_valid_coordinate("not-a-number", 77.5))

    def test_haversine_distance(self):
        # Same point is 0
        self.assertAlmostEqual(haversine_meters(13.1, 77.5, 13.1, 77.5), 0.0, places=3)
        # ~111 km per degree of latitude
        dist = haversine_meters(13.0, 77.5, 14.0, 77.5)
        self.assertTrue(110_000 < dist < 112_500)

    def test_configurable_radius_clustering(self):
        incidents = [
            {
                "id": "INC-1",
                "location": "Point A",
                "latitude": 13.1000,
                "longitude": 77.5900,
                "timestamp": "2026-12-25T10:00:00+00:00",
                "detection_type": "open_fire",
                "confidence": 0.92,
                "risk_level": "high",
            },
            {
                "id": "INC-2",
                "location": "Point B (~450m away)",
                "latitude": 13.1035,
                "longitude": 77.5920,
                "timestamp": "2026-12-25T11:00:00+00:00",
                "detection_type": "waste_pile_burning",
                "confidence": 0.85,
                "risk_level": "high",
            },
            {
                "id": "INC-3",
                "location": "Point C (~3km away)",
                "latitude": 13.1280,
                "longitude": 77.6100,
                "timestamp": "2026-12-25T12:00:00+00:00",
                "detection_type": "smoke_plume",
                "confidence": 0.72,
                "risk_level": "moderate",
            },
        ]

        # At 650m radius: INC-1 and INC-2 group together, INC-3 is separate
        hotspots_650, mapping_650 = cluster_incidents(incidents, radius_meters=650)
        self.assertEqual(len(hotspots_650), 2)
        self.assertEqual(mapping_650["INC-1"], mapping_650["INC-2"])
        self.assertNotEqual(mapping_650["INC-1"], mapping_650["INC-3"])

        # At 200m radius: all 3 are separate clusters
        hotspots_200, _ = cluster_incidents(incidents, radius_meters=200)
        self.assertEqual(len(hotspots_200), 3)

        # Invalid radius raises ValueError
        with self.assertRaises(ValueError):
            cluster_incidents(incidents, radius_meters=0)

    def test_missing_and_invalid_coordinates_do_not_crash(self):
        incidents = [
            {
                "id": "INC-VALID",
                "location": "Valid",
                "latitude": 13.10,
                "longitude": 77.59,
                "timestamp": "2026-12-25T10:00:00+00:00",
                "detection_type": "smoke_plume",
                "confidence": 0.7,
                "risk_level": "normal",
            },
            {
                "id": "INC-NONE",
                "latitude": None,
                "longitude": None,
                "timestamp": "2026-12-25T10:00:00+00:00",
                "detection_type": "open_fire",
                "confidence": 0.9,
                "risk_level": "high",
            },
            {
                "id": "INC-NAN",
                "latitude": math.nan,
                "longitude": 77.59,
                "timestamp": "2026-12-25T10:00:00+00:00",
                "detection_type": "open_fire",
                "confidence": 0.9,
                "risk_level": "high",
            },
            {
                "id": "INC-OOB",
                "latitude": 120.0,
                "longitude": 77.59,
                "timestamp": "2026-12-25T10:00:00+00:00",
                "detection_type": "open_fire",
                "confidence": 0.9,
                "risk_level": "high",
            },
        ]
        hotspots, mapping = cluster_incidents(incidents, radius_meters=650)
        self.assertEqual(len(hotspots), 1)
        self.assertEqual(hotspots[0]["incident_count"], 1)
        self.assertIn("INC-VALID", mapping)
        self.assertNotIn("INC-NONE", mapping)

    def test_frequency_severity_and_risk_classification(self):
        self.assertEqual(classify_hotspot_risk(1, 0.45), ("normal", "Normal"))
        self.assertEqual(classify_hotspot_risk(2, 0.60), ("moderate", "Moderate"))
        self.assertEqual(classify_hotspot_risk(3, 0.75), ("high", "High"))
        self.assertEqual(classify_hotspot_risk(4, 0.50), ("high", "High"))

        sev = compute_incident_severity(
            {"detection_type": "open_fire", "risk_level": "critical", "confidence": 0.95}
        )
        self.assertGreater(sev, 0.9)


if __name__ == "__main__":
    unittest.main()
