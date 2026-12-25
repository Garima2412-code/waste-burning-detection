"""Synchronizes incident clustering, hotspot storage, and linked interventions."""

from __future__ import annotations

import sqlite3
from collections import Counter
from typing import Any, Dict, List

from backend import config
from backend.services.clustering import cluster_incidents
from backend.services.interventions import sync_hotspot_interventions


def _assign_stable_hotspot_ids(
    hotspots: List[Dict[str, Any]],
    incident_to_hotspot: Dict[str, str],
    incidents: List[Dict[str, Any]],
) -> tuple[List[Dict[str, Any]], Dict[str, str]]:
    """Preserve existing HS-xx IDs for clusters whose incidents already had a hotspot_id."""
    prev_hs_by_inc = {
        str(inc["id"]): str(inc["hotspot_id"])
        for inc in incidents
        if inc.get("id") and inc.get("hotspot_id")
    }

    # Collect existing numeric IDs to avoid collisions
    used_ids: set[str] = set()
    max_num = 0
    for hs_id in prev_hs_by_inc.values():
        if hs_id.startswith("HS-"):
            try:
                max_num = max(max_num, int(hs_id.split("-")[1]))
            except (IndexError, ValueError):
                pass

    # Group incident IDs by temporary cluster ID
    temp_to_inc_ids: Dict[str, List[str]] = {}
    for inc_id, temp_id in incident_to_hotspot.items():
        temp_to_inc_ids.setdefault(temp_id, []).append(inc_id)

    temp_to_stable: Dict[str, str] = {}
    for hs in hotspots:
        temp_id = hs["id"]
        inc_ids = temp_to_inc_ids.get(temp_id, [])
        votes = Counter(prev_hs_by_inc[i] for i in inc_ids if i in prev_hs_by_inc)
        chosen = None
        for candidate, _ in votes.most_common():
            if candidate not in used_ids:
                chosen = candidate
                break
        if chosen is None:
            max_num += 1
            chosen = f"HS-{max_num:02d}"
        used_ids.add(chosen)
        temp_to_stable[temp_id] = chosen
        hs["id"] = chosen

    stable_mapping = {
        inc_id: temp_to_stable[temp_id]
        for inc_id, temp_id in incident_to_hotspot.items()
    }
    return hotspots, stable_mapping


def recompute_hotspots_in_db(
    conn: sqlite3.Connection,
    radius_meters: float = config.DEFAULT_CLUSTER_RADIUS_METERS,
) -> List[Dict[str, Any]]:
    """Recompute all hotspot clusters from persisted incidents and sync interventions."""
    incident_rows = conn.execute(
        """
        SELECT id, title, location, zone, latitude, longitude, timestamp,
               detection_type, confidence, risk_level, status, hotspot_id
        FROM incidents
        """
    ).fetchall()
    incidents = [dict(r) for r in incident_rows]

    hotspots, incident_to_hotspot = cluster_incidents(
        incidents,
        radius_meters=radius_meters,
    )
    hotspots, incident_to_hotspot = _assign_stable_hotspot_ids(
        hotspots,
        incident_to_hotspot,
        incidents,
    )

    # Clear previous hotspot_id assignments and replace hotspots snapshot
    conn.execute("UPDATE incidents SET hotspot_id = NULL")
    for inc_id, hs_id in incident_to_hotspot.items():
        conn.execute(
            "UPDATE incidents SET hotspot_id = ? WHERE id = ?",
            (hs_id, inc_id),
        )

    conn.execute("DELETE FROM hotspots")
    for hs in hotspots:
        conn.execute(
            """
            INSERT INTO hotspots (
                id, name, zone, latitude, longitude, radius_meters,
                incident_count, avg_confidence, severity_score, frequency_score,
                risk_level, risk_category, dominant_type, trend,
                description, recommendation, last_detected, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                hs["id"],
                hs["name"],
                hs["zone"],
                hs["latitude"],
                hs["longitude"],
                hs["radius_meters"],
                hs["incident_count"],
                hs["avg_confidence"],
                hs["severity_score"],
                hs["frequency_score"],
                hs["risk_level"],
                hs["risk_category"],
                hs["dominant_type"],
                hs["trend"],
                hs["description"],
                hs["recommendation"],
                hs["last_detected"],
                hs["updated_at"],
            ),
        )

    sync_hotspot_interventions(conn, hotspots)
    return hotspots
