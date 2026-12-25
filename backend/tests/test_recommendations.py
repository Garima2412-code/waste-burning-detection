"""Tests for rule-based hotspot recommendations (Part 2)."""

import unittest

from backend.services.recommendations import generate_hotspot_recommendation


class TestRecommendations(unittest.TestCase):
    def test_high_risk_recurring(self):
        rec = generate_hotspot_recommendation(
            risk_category="High",
            incident_count=4,
            severity_score=0.88,
            dominant_type="open_fire",
            is_recurring=True,
        )
        self.assertEqual(rec["priority"], "high")
        self.assertIn("Immediate intervention", rec["recommendation"])

    def test_high_risk_single(self):
        rec = generate_hotspot_recommendation(
            risk_category="High",
            incident_count=1,
            severity_score=0.85,
            dominant_type="waste_pile_burning",
            is_recurring=False,
        )
        self.assertEqual(rec["priority"], "high")
        self.assertIn("municipal field inspection", rec["recommendation"].lower())

    def test_moderate_risk_recurring(self):
        rec = generate_hotspot_recommendation(
            risk_category="Moderate",
            incident_count=2,
            severity_score=0.62,
            dominant_type="smoke_plume",
            is_recurring=True,
        )
        self.assertEqual(rec["priority"], "moderate")
        self.assertIn("Increased inspection", rec["recommendation"])

    def test_normal_risk(self):
        rec = generate_hotspot_recommendation(
            risk_category="Normal",
            incident_count=1,
            severity_score=0.40,
            dominant_type="agricultural_residue",
            is_recurring=False,
        )
        self.assertEqual(rec["priority"], "normal")
        self.assertIn("routine monitoring", rec["recommendation"].lower())


if __name__ == "__main__":
    unittest.main()
