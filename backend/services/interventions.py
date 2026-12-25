"""Intervention status tracking and persistence service (Part 3)."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

VALID_INTERVENTION_STATUSES = ("pending", "in_progress", "completed")


def validate_status(status: str) -> str:
    """Validate and normalize an intervention status value."""
    normalized = str(status).strip().lower()
    if normalized not in VALID_INTERVENTION_STATUSES:
        raise ValueError(
            f"Invalid intervention status '{status}'. "
            f"Must be one of: {', '.join(VALID_INTERVENTION_STATUSES)}."
        )
    return normalized


def sync_hotspot_interventions(
    conn: sqlite3.Connection,
    hotspots: List[Dict[str, Any]],
) -> None:
    """Ensure every active hotspot has a linked intervention record.

    Preserves existing user-modified statuses (pending, in_progress, completed)
    while updating hotspot metadata and recommendations if the hotspot is not yet
    completed.
    """
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    existing_rows = conn.execute(
        "SELECT id, hotspot_id, status, assigned_unit FROM interventions"
    ).fetchall()
    by_hotspot = {row["hotspot_id"]: dict(row) for row in existing_rows}

    next_num = 1
    for row in existing_rows:
        raw_id = str(row["id"])
        if raw_id.startswith("INT-"):
            try:
                next_num = max(next_num, int(raw_id.split("-")[1]) + 1)
            except (IndexError, ValueError):
                pass

    for hs in hotspots:
        hs_id = hs["id"]
        priority = hs.get("recommendation_priority") or hs.get("risk_level", "normal")
        days_due = 1 if priority == "high" else (3 if priority == "moderate" else 7)
        due_date = (now + timedelta(days=days_due)).date().isoformat()

        if hs_id in by_hotspot:
            existing = by_hotspot[hs_id]
            if existing["status"] != "completed":
                conn.execute(
                    """
                    UPDATE interventions
                    SET title = ?,
                        hotspot_name = ?,
                        priority = ?,
                        recommendation = ?,
                        estimated_impact = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        hs.get("recommendation_title", "Hotspot Intervention"),
                        hs["name"],
                        priority,
                        hs["recommendation"],
                        hs.get("estimated_impact", ""),
                        now_iso,
                        existing["id"],
                    ),
                )
        else:
            int_id = f"INT-{next_num:03d}"
            next_num += 1
            conn.execute(
                """
                INSERT INTO interventions (
                    id, title, hotspot_id, hotspot_name, incident_id,
                    priority, status, assigned_unit, due_date,
                    recommendation, estimated_impact, updated_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)
                """,
                (
                    int_id,
                    hs.get("recommendation_title", "Hotspot Intervention"),
                    hs_id,
                    hs["name"],
                    None,
                    priority,
                    hs.get("assigned_unit", "Municipal Field Response Team"),
                    due_date,
                    hs["recommendation"],
                    hs.get("estimated_impact", ""),
                    now_iso,
                    now_iso,
                ),
            )


def list_interventions(
    conn: sqlite3.Connection,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    hotspot_id: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Fetch interventions with optional status, priority, and hotspot filters."""
    clauses: List[str] = []
    params: List[Any] = []

    if status and status.lower() != "all":
        validated = validate_status(status)
        clauses.append("status = ?")
        params.append(validated)

    if priority and priority.lower() != "all":
        clauses.append("LOWER(priority) = ?")
        params.append(priority.strip().lower())

    if hotspot_id:
        clauses.append("hotspot_id = ?")
        params.append(hotspot_id)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(
        f"""
        SELECT id, title, hotspot_id, hotspot_name, incident_id,
               priority, status, assigned_unit, due_date,
               recommendation, estimated_impact, updated_at
        FROM interventions
        {where_sql}
        ORDER BY
            CASE LOWER(priority)
                WHEN 'critical' THEN 4
                WHEN 'high' THEN 3
                WHEN 'moderate' THEN 2
                ELSE 1
            END DESC,
            due_date ASC,
            id ASC
        """,
        params,
    ).fetchall()
    return [dict(row) for row in rows]


def update_intervention_status(
    conn: sqlite3.Connection,
    intervention_id: str,
    status: str,
    assigned_unit: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Persist an intervention status update and return the updated record."""
    validated_status = validate_status(status)
    existing = conn.execute(
        "SELECT id FROM interventions WHERE id = ?",
        (intervention_id,),
    ).fetchone()
    if existing is None:
        return None

    now_iso = datetime.now(timezone.utc).isoformat()
    if assigned_unit is not None:
        conn.execute(
            """
            UPDATE interventions
            SET status = ?, assigned_unit = ?, updated_at = ?
            WHERE id = ?
            """,
            (validated_status, assigned_unit.strip(), now_iso, intervention_id),
        )
    else:
        conn.execute(
            """
            UPDATE interventions
            SET status = ?, updated_at = ?
            WHERE id = ?
            """,
            (validated_status, now_iso, intervention_id),
        )

    row = conn.execute(
        """
        SELECT id, title, hotspot_id, hotspot_name, incident_id,
               priority, status, assigned_unit, due_date,
               recommendation, estimated_impact, updated_at
        FROM interventions
        WHERE id = ?
        """,
        (intervention_id,),
    ).fetchone()
    return dict(row) if row else None
