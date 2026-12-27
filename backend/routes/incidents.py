"""Incidents query and creation endpoints with authentication and ownership tracking."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.auth import get_current_user, require_operator
from backend.database import db_session
from backend.schemas import IncidentCreate
from backend.services.clustering import is_valid_coordinate
from backend.services.hotspot_sync import recompute_hotspots_in_db

router = APIRouter(tags=["incidents"])


@router.get("/incidents")
def get_incidents(
    search: Optional[str] = Query(default=None),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    detection_type: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    mine: bool = Query(default=False),
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """List incidents with optional filtering (requires authenticated user)."""
    clauses: List[str] = []
    params: List[Any] = []

    if mine:
        clauses.append("owner_id = ?")
        params.append(current_user["id"])

    if search and search.strip():
        q = f"%{search.strip().lower()}%"
        clauses.append(
            "(LOWER(id) LIKE ? OR LOWER(title) LIKE ? OR LOWER(location) LIKE ? OR LOWER(zone) LIKE ? OR LOWER(COALESCE(hotspot_id, '')) LIKE ?)"
        )
        params.extend([q, q, q, q, q])

    if detection_type and detection_type.lower() != "all":
        clauses.append("detection_type = ?")
        params.append(detection_type.strip())

    if risk_level and risk_level.lower() != "all":
        rl = risk_level.strip().lower()
        if rl == "low":
            clauses.append("LOWER(risk_level) IN ('low', 'normal')")
        else:
            clauses.append("LOWER(risk_level) = ?")
            params.append(rl)

    if status and status.lower() != "all":
        clauses.append("LOWER(status) = ?")
        params.append(status.strip().lower())

    if start_date:
        clauses.append("SUBSTR(timestamp, 1, 10) >= ?")
        params.append(start_date.strip())

    if end_date:
        clauses.append("SUBSTR(timestamp, 1, 10) <= ?")
        params.append(end_date.strip())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with db_session() as conn:
        rows = conn.execute(
            f"SELECT * FROM incidents {where_sql} ORDER BY timestamp DESC, created_at DESC",
            params,
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/incidents/{incident_id}")
def get_incident_by_id(
    incident_id: str,
    _current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Fetch a single incident record by ID."""
    with db_session() as conn:
        row = conn.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"Incident '{incident_id}' not found.")
    return dict(row)


@router.post("/incidents", status_code=201)
def create_incident(
    payload: IncidentCreate,
    current_user: Dict[str, Any] = Depends(require_operator),
) -> Dict[str, Any]:
    """Create an incident record linked to the authenticated operator/admin and recompute hotspots."""
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(
            status_code=400,
            detail="Both latitude and longitude must be provided together.",
        )
    if payload.latitude is not None and not is_valid_coordinate(payload.latitude, payload.longitude):
        raise HTTPException(
            status_code=400,
            detail="Coordinates out of valid WGS84 range (latitude [-90, 90], longitude [-180, 180]).",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    ts_iso = payload.timestamp or now_iso
    inc_id = f"INC-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    title = payload.title or f"{payload.detection_type.replace('_', ' ').title()} Incident"
    risk = (payload.risk_level or ("high" if payload.confidence >= 0.8 else "moderate")).lower()
    reported_by = (payload.reported_by or current_user["name"]).strip()

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO incidents (
                id, title, location, zone, latitude, longitude, timestamp,
                detection_type, confidence, risk_level, status, hotspot_id,
                reported_by, notes, image_url, annotated_image_url, image_hash,
                owner_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, NULL, ?, ?)
            """,
            (
                inc_id,
                title,
                payload.location,
                payload.zone,
                payload.latitude,
                payload.longitude,
                ts_iso,
                payload.detection_type,
                payload.confidence,
                risk,
                payload.status,
                reported_by,
                payload.notes,
                payload.image_url,
                payload.annotated_image_url,
                current_user["id"],
                now_iso,
            ),
        )
        recompute_hotspots_in_db(conn)
        row = conn.execute("SELECT * FROM incidents WHERE id = ?", (inc_id,)).fetchone()

    return dict(row)
