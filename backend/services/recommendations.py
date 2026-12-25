"""Rule-based recommendation engine for waste-burning hotspots (Part 2)."""

from __future__ import annotations

from typing import Dict


def generate_hotspot_recommendation(
    *,
    risk_category: str,
    incident_count: int,
    severity_score: float,
    dominant_type: str = "waste_pile_burning",
    is_recurring: bool = False,
) -> Dict[str, str]:
    """Generate a meaningful rule-based recommendation from hotspot telemetry.

    Considers incident frequency, severity, risk category, and recurrence in the
    same geographical area.
    """
    normalized_risk = risk_category.strip().lower()
    recurring = is_recurring or incident_count >= 2

    type_context = {
        "open_fire": "active open-fire ignitions",
        "waste_pile_burning": "accumulated waste-pile combustion",
        "smoke_plume": "persistent smoke plumes",
        "mixed_combustion": "mixed refuse burning",
        "agricultural_residue": "dry foliage and residue burning",
    }.get(dominant_type, "waste-burning activity")

    if normalized_risk == "high" and recurring:
        return {
            "title": "Immediate Intervention for High-Risk Recurring Hotspot",
            "priority": "high",
            "assigned_unit": "Rapid Response Fire & Municipal Enforcement Unit",
            "recommendation": (
                f"Immediate intervention required: {incident_count} recurring incidents "
                f"detected ({type_context}, severity {severity_score:.2f}). Deploy rapid-response "
                "suppression team, establish evening/night patrol perimeter, and enforce strict "
                "anti-dumping penalties."
            ),
            "estimated_impact": (
                "Targets rapid containment of recurring high-severity ignitions within 48 hours."
            ),
        }

    if normalized_risk == "high":
        return {
            "title": "Municipal Field Inspection & Urgent Containment",
            "priority": "high",
            "assigned_unit": "Municipal Field Inspection Division",
            "recommendation": (
                f"Dispatch municipal field inspection team immediately to address high-severity "
                f"{type_context} (severity {severity_score:.2f}). Clear combustible waste "
                "stockpiles and issue compliance notices."
            ),
            "estimated_impact": (
                "Prevents escalation into a recurring high-risk burning corridor."
            ),
        }

    if normalized_risk == "moderate" and recurring:
        return {
            "title": "Increased Inspection & Scheduled Clearance",
            "priority": "moderate",
            "assigned_unit": "Ward Sanitation & Inspection Team",
            "recommendation": (
                f"Increased inspection recommended: {incident_count} recurring events involving "
                f"{type_context}. Schedule twice-weekly sanitation patrols, clear roadside "
                "refuse, and install warning signage."
            ),
            "estimated_impact": (
                "Reduces repeat dumping and smoke events by 35-50% over two weeks."
            ),
        }

    if normalized_risk == "moderate":
        return {
            "title": "Municipal Field Inspection & Waste Audit",
            "priority": "moderate",
            "assigned_unit": "Ward Sanitation & Inspection Team",
            "recommendation": (
                f"Conduct municipal field inspection for {type_context} "
                f"(severity {severity_score:.2f}). Verify local waste pickup schedules and "
                "engage nearby commercial or residential units."
            ),
            "estimated_impact": (
                "Addresses localized combustion before repeat incidents develop."
            ),
        }

    return {
        "title": "Routine Monitoring & Preventive Advisory",
        "priority": "normal",
        "assigned_unit": "Local Ward Monitoring Desk",
        "recommendation": (
            f"Maintain routine monitoring for low-frequency {type_context}. Continue periodic "
            "camera/drone checks and share preventive zero-burning advisories with local stewards."
        ),
        "estimated_impact": (
            "Sustains low incident frequency through preventive oversight."
        ),
    }
