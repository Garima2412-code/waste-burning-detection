"""Geographical distance-based clustering and hotspot risk scoring (Part 1)."""

from __future__ import annotations

import math
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend import config
from backend.services.recommendations import generate_hotspot_recommendation

EARTH_RADIUS_METERS = 6_371_000.0

TYPE_SEVERITY_WEIGHTS: Dict[str, float] = {
    "open_fire": 1.0,
    "waste_pile_burning": 0.85,
    "mixed_combustion": 0.72,
    "smoke_plume": 0.62,
    "agricultural_residue": 0.50,
}

RISK_SEVERITY_WEIGHTS: Dict[str, float] = {
    "critical": 1.0,
    "high": 0.82,
    "moderate": 0.55,
    "medium": 0.55,
    "normal": 0.30,
    "low": 0.30,
}


def is_valid_coordinate(lat: Any, lng: Any) -> bool:
    """Return True if lat/lng are finite numbers within valid WGS84 bounds."""
    if lat is None or lng is None or isinstance(lat, bool) or isinstance(lng, bool):
        return False
    try:
        lat_f = float(lat)
        lng_f = float(lng)
    except (TypeError, ValueError):
        return False
    if not (math.isfinite(lat_f) and math.isfinite(lng_f)):
        return False
    return -90.0 <= lat_f <= 90.0 and -180.0 <= lng_f <= 180.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in meters between two WGS84 coordinates."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_METERS * c


def compute_incident_severity(incident: Dict[str, Any]) -> float:
    """Compute normalized severity score in [0, 1] for a single incident."""
    det_type = str(incident.get("detection_type", "")).lower().strip()
    risk = str(incident.get("risk_level", "")).lower().strip()
    confidence_raw = incident.get("confidence", 0.7)
    try:
        confidence = float(confidence_raw)
    except (TypeError, ValueError):
        confidence = 0.7
    confidence = max(0.0, min(1.0, confidence))

    type_weight = TYPE_SEVERITY_WEIGHTS.get(det_type, 0.65)
    risk_weight = RISK_SEVERITY_WEIGHTS.get(risk, 0.50)
    return round(0.45 * type_weight + 0.35 * risk_weight + 0.20 * confidence, 4)


def classify_hotspot_risk(incident_count: int, severity_score: float) -> Tuple[str, str]:
    """Classify hotspot into Normal, Moderate, or High risk category.

    Returns (risk_level_lowercase, risk_category_titlecase).
    """
    if (
        (incident_count >= 3 and severity_score >= 0.60)
        or incident_count >= 4
        or (incident_count >= 2 and severity_score >= 0.80)
    ):
        return "high", "High"
    if incident_count >= 2 or severity_score >= 0.65:
        return "moderate", "Moderate"
    return "normal", "Normal"


def _parse_iso(ts: Optional[str]) -> Optional[datetime]:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
    except ValueError:
        return None


def cluster_incidents(
    incidents: List[Dict[str, Any]],
    radius_meters: float = config.DEFAULT_CLUSTER_RADIUS_METERS,
) -> Tuple[List[Dict[str, Any]], Dict[str, str]]:
    """Group incidents geographically using distance-based clustering.

    Args:
        incidents: List of incident dicts. Incidents with missing/invalid coordinates
            are safely skipped from clustering without raising errors.
        radius_meters: Maximum distance in meters from cluster centroid.

    Returns:
        Tuple of (list of computed hotspot dicts, mapping of incident_id -> hotspot_id).
    """
    if radius_meters <= 0:
        raise ValueError("radius_meters must be positive")

    valid_incidents = [
        inc
        for inc in incidents
        if is_valid_coordinate(inc.get("latitude"), inc.get("longitude"))
    ]

    # Deterministic ordering: newest first, then id
    valid_incidents.sort(
        key=lambda x: (str(x.get("timestamp", "")), str(x.get("id", ""))),
        reverse=True,
    )

    clusters: List[Dict[str, Any]] = []
    for inc in valid_incidents:
        lat = float(inc["latitude"])
        lng = float(inc["longitude"])

        best_cluster = None
        best_dist = float("inf")
        for cluster in clusters:
            dist = haversine_meters(lat, lng, cluster["lat"], cluster["lng"])
            if dist <= radius_meters and dist < best_dist:
                best_dist = dist
                best_cluster = cluster

        if best_cluster is None:
            clusters.append(
                {
                    "lat": lat,
                    "lng": lng,
                    "items": [inc],
                }
            )
        else:
            best_cluster["items"].append(inc)
            n = len(best_cluster["items"])
            best_cluster["lat"] = sum(float(i["latitude"]) for i in best_cluster["items"]) / n
            best_cluster["lng"] = sum(float(i["longitude"]) for i in best_cluster["items"]) / n

    now_iso = datetime.now(timezone.utc).isoformat()
    hotspots: List[Dict[str, Any]] = []
    incident_to_hotspot: Dict[str, str] = {}

    for idx, cluster in enumerate(clusters, start=1):
        items = cluster["items"]
        count = len(items)
        hotspot_id = f"HS-{idx:02d}"

        for item in items:
            if item.get("id"):
                incident_to_hotspot[str(item["id"])] = hotspot_id

        severities = [compute_incident_severity(i) for i in items]
        avg_severity = round(sum(severities) / count, 4)
        max_severity = max(severities)
        severity_score = round(0.65 * avg_severity + 0.35 * max_severity, 4)

        avg_conf = round(
            sum(float(i.get("confidence", 0.0) or 0.0) for i in items) / count, 3
        )

        # Frequency score normalized in [0, 1] (5+ incidents saturates at 1.0)
        frequency_score = round(min(1.0, count / 5.0), 4)

        risk_level, risk_category = classify_hotspot_risk(count, severity_score)

        type_counts = Counter(
            str(i.get("detection_type") or "waste_pile_burning") for i in items
        )
        dominant_type = type_counts.most_common(1)[0][0]

        timestamps = [str(i.get("timestamp", "")) for i in items if i.get("timestamp")]
        last_detected = max(timestamps) if timestamps else None
        distinct_days = {
            dt.date().isoformat()
            for ts in timestamps
            if (dt := _parse_iso(ts)) is not None
        }
        is_recurring = count >= 2 and (len(distinct_days) >= 2 or count >= 2)

        rec_bundle = generate_hotspot_recommendation(
            risk_category=risk_category,
            incident_count=count,
            severity_score=severity_score,
            dominant_type=dominant_type,
            is_recurring=is_recurring,
        )

        primary = items[0]
        location_label = str(primary.get("location") or "").strip()
        zone_label = str(primary.get("zone") or "").strip() or "Monitored Zone"
        name = (
            location_label
            if location_label
            else f"Cluster {hotspot_id} ({cluster['lat']:.4f}, {cluster['lng']:.4f})"
        )

        hotspots.append(
            {
                "id": hotspot_id,
                "name": name,
                "zone": zone_label,
                "latitude": round(cluster["lat"], 6),
                "longitude": round(cluster["lng"], 6),
                "radius_meters": float(radius_meters),
                "incident_count": count,
                "avg_confidence": avg_conf,
                "severity_score": severity_score,
                "frequency_score": frequency_score,
                "risk_level": risk_level,
                "risk_category": risk_category,
                "dominant_type": dominant_type,
                "trend": f"+{min(count * 8, 45)}%" if is_recurring else "0%",
                "description": (
                    f"{count} waste-burning incident(s) within {int(radius_meters)}m radius; "
                    f"dominant type: {dominant_type.replace('_', ' ')}."
                ),
                "recommendation": rec_bundle["recommendation"],
                "recommendation_title": rec_bundle["title"],
                "recommendation_priority": rec_bundle["priority"],
                "assigned_unit": rec_bundle["assigned_unit"],
                "estimated_impact": rec_bundle["estimated_impact"],
                "last_detected": last_detected,
                "updated_at": now_iso,
            }
        )

    # Sort hotspots by risk rank then incident count descending
    risk_order = {"high": 3, "moderate": 2, "normal": 1}
    hotspots.sort(
        key=lambda h: (risk_order.get(h["risk_level"], 0), h["incident_count"]),
        reverse=True,
    )
    return hotspots, incident_to_hotspot
