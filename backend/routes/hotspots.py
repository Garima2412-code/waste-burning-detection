"""Hotspots endpoint with authentication and admin guard for re-clustering."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend import config
from backend.auth import get_current_user
from backend.database import db_session
from backend.services.hotspot_sync import recompute_hotspots_in_db

router = APIRouter(tags=["hotspots"])


@router.get("/hotspots")
def get_hotspots(
    radius_meters: Optional[float] = Query(default=None, gt=0),
    risk_level: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """Return clustered hotspots with frequency, severity, risk, and recommendations."""
    target_radius = radius_meters or config.DEFAULT_CLUSTER_RADIUS_METERS
    if target_radius <= 0:
        raise HTTPException(status_code=400, detail="radius_meters must be positive.")

    # Only administrators may trigger cluster recomputation that mutates stored hotspots.
    if radius_meters is not None and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only administrators can recompute hotspot clusters with a custom radius.",
        )

    with db_session() as conn:
        if radius_meters is not None:
            recompute_hotspots_in_db(conn, radius_meters=target_radius)

        clauses: List[str] = []
        params: List[Any] = []
        if risk_level and risk_level.lower() != "all":
            rl = risk_level.strip().lower()
            if rl == "low":
                clauses.append("LOWER(h.risk_level) IN ('low', 'normal')")
            else:
                clauses.append("LOWER(h.risk_level) = ?")
                params.append(rl)

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = conn.execute(
            f"""
            SELECT h.*,
                   (SELECT COUNT(*) FROM interventions iv WHERE iv.hotspot_id = h.id) AS linked_interventions
            FROM hotspots h
            {where_sql}
            ORDER BY
                CASE LOWER(h.risk_level)
                    WHEN 'critical' THEN 4
                    WHEN 'high' THEN 3
                    WHEN 'moderate' THEN 2
                    ELSE 1
                END DESC,
                h.incident_count DESC
            """,
            params,
        ).fetchall()

    return [dict(row) for row in rows]
