"""Intervention creation, status tracking, officer assignment, and history service."""

from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

VALID_INTERVENTION_STATUSES = ("pending", "in_progress", "completed")
VALID_PRIORITIES = ("low", "normal", "moderate", "high", "critical")


def validate_status(status: str) -> str:
    """Validate and normalize an intervention status value."""
    normalized = str(status).strip().lower()
    if normalized not in VALID_INTERVENTION_STATUSES:
        raise ValueError(
            f"Invalid intervention status '{status}'. "
            f"Must be one of: {', '.join(VALID_INTERVENTION_STATUSES)}."
        )
    return normalized


def _fetch_intervention_row(conn: sqlite3.Connection, intervention_id: str) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        """
        SELECT iv.id, iv.title, iv.hotspot_id, iv.hotspot_name, iv.incident_id,
               iv.priority, iv.status, iv.assigned_unit,
               iv.assigned_officer_id, u.name AS assigned_officer_name,
               COALESCE(iv.notes, '') AS notes,
               iv.due_date, iv.recommendation, iv.estimated_impact,
               iv.updated_at, iv.created_at
        FROM interventions iv
        LEFT JOIN users u ON u.id = iv.assigned_officer_id
        WHERE iv.id = ?
        """,
        (intervention_id,),
    ).fetchone()
    return dict(row) if row else None


def _next_intervention_id(conn: sqlite3.Connection) -> str:
    rows = conn.execute("SELECT id FROM interventions").fetchall()
    next_num = 1
    for row in rows:
        raw_id = str(row["id"])
        if raw_id.startswith("INT-"):
            try:
                next_num = max(next_num, int(raw_id.split("-")[1]) + 1)
            except (IndexError, ValueError):
                pass
    return f"INT-{next_num:03d}"


def record_intervention_history(
    conn: sqlite3.Connection,
    *,
    intervention_id: str,
    previous_status: Optional[str],
    new_status: str,
    changed_by_user: Optional[Dict[str, Any]] = None,
    notes: str = "",
) -> None:
    """Insert an audit row into intervention_history."""
    now_iso = datetime.now(timezone.utc).isoformat()
    hist_id = f"HIST-{uuid.uuid4().hex[:10].upper()}"
    conn.execute(
        """
        INSERT INTO intervention_history (
            id, intervention_id, changed_by_user_id, changed_by_name,
            changed_by_role, previous_status, new_status, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            hist_id,
            intervention_id,
            changed_by_user.get("id") if changed_by_user else None,
            changed_by_user.get("name", "System Sync") if changed_by_user else "System Sync",
            changed_by_user.get("role", "system") if changed_by_user else "system",
            previous_status,
            new_status,
            notes.strip(),
            now_iso,
        ),
    )


def list_intervention_history(
    conn: sqlite3.Connection,
    intervention_id: str,
) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, intervention_id, changed_by_user_id, changed_by_name,
               changed_by_role, previous_status, new_status, notes, created_at
        FROM intervention_history
        WHERE intervention_id = ?
        ORDER BY created_at DESC
        """,
        (intervention_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def sync_hotspot_interventions(
    conn: sqlite3.Connection,
    hotspots: List[Dict[str, Any]],
) -> None:
    """Ensure every active hotspot has a linked intervention record.

    Preserves existing user-modified statuses (pending, in_progress, completed)
    and officer assignments while updating hotspot metadata and recommendations
    if the hotspot is not yet completed.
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
                    priority, status, assigned_unit, assigned_officer_id, notes,
                    due_date, recommendation, estimated_impact, updated_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NULL, '', ?, ?, ?, ?, ?)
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
            record_intervention_history(
                conn,
                intervention_id=int_id,
                previous_status=None,
                new_status="pending",
                changed_by_user=None,
                notes=f"Auto-created from hotspot cluster {hs_id}.",
            )


def create_intervention(
    conn: sqlite3.Connection,
    *,
    title: str,
    hotspot_id: str,
    priority: str,
    recommendation: str,
    assigned_unit: str = "Municipal Field Response Team",
    assigned_officer_id: Optional[str] = None,
    incident_id: Optional[str] = None,
    due_date: Optional[str] = None,
    estimated_impact: str = "",
    notes: str = "",
    created_by_user: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Create a manual intervention linked to an existing hotspot."""
    hs = conn.execute("SELECT id, name FROM hotspots WHERE id = ?", (hotspot_id,)).fetchone()
    if hs is None:
        raise LookupError(f"Hotspot '{hotspot_id}' not found.")

    if incident_id:
        inc = conn.execute("SELECT id FROM incidents WHERE id = ?", (incident_id,)).fetchone()
        if inc is None:
            raise LookupError(f"Incident '{incident_id}' not found.")

    if assigned_officer_id:
        officer = conn.execute(
            "SELECT id, role, is_active FROM users WHERE id = ?",
            (assigned_officer_id,),
        ).fetchone()
        if officer is None:
            raise ValueError(f"Assigned officer '{assigned_officer_id}' not found.")
        if officer["role"] not in ("officer", "admin"):
            raise ValueError("Interventions can only be assigned to a Municipal Officer or Admin.")
        if not bool(officer["is_active"]):
            raise ValueError("Cannot assign an intervention to an inactive account.")

    clean_priority = str(priority or "moderate").strip().lower()
    if clean_priority not in VALID_PRIORITIES:
        raise ValueError(f"Invalid priority '{priority}'.")

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    int_id = _next_intervention_id(conn)
    target_due = due_date or (
        now + timedelta(days=1 if clean_priority in ("critical", "high") else 3)
    ).date().isoformat()

    conn.execute(
        """
        INSERT INTO interventions (
            id, title, hotspot_id, hotspot_name, incident_id,
            priority, status, assigned_unit, assigned_officer_id, notes,
            due_date, recommendation, estimated_impact, updated_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            int_id,
            title.strip(),
            hs["id"],
            hs["name"],
            incident_id,
            clean_priority,
            (assigned_unit or "Municipal Field Response Team").strip(),
            assigned_officer_id or None,
            (notes or "").strip(),
            target_due,
            recommendation.strip(),
            (estimated_impact or "").strip(),
            now_iso,
            now_iso,
        ),
    )

    record_intervention_history(
        conn,
        intervention_id=int_id,
        previous_status=None,
        new_status="pending",
        changed_by_user=created_by_user,
        notes=notes or "Intervention created and assigned.",
    )

    created = _fetch_intervention_row(conn, int_id)
    assert created is not None
    return created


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
        clauses.append("iv.status = ?")
        params.append(validated)

    if priority and priority.lower() != "all":
        pr = priority.strip().lower()
        if pr == "low":
            clauses.append("LOWER(iv.priority) IN ('low', 'normal')")
        else:
            clauses.append("LOWER(iv.priority) = ?")
            params.append(pr)

    if hotspot_id:
        clauses.append("iv.hotspot_id = ?")
        params.append(hotspot_id)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(
        f"""
        SELECT iv.id, iv.title, iv.hotspot_id, iv.hotspot_name, iv.incident_id,
               iv.priority, iv.status, iv.assigned_unit,
               iv.assigned_officer_id, u.name AS assigned_officer_name,
               COALESCE(iv.notes, '') AS notes,
               iv.due_date, iv.recommendation, iv.estimated_impact,
               iv.updated_at, iv.created_at
        FROM interventions iv
        LEFT JOIN users u ON u.id = iv.assigned_officer_id
        {where_sql}
        ORDER BY
            CASE LOWER(iv.priority)
                WHEN 'critical' THEN 4
                WHEN 'high' THEN 3
                WHEN 'moderate' THEN 2
                ELSE 1
            END DESC,
            iv.due_date ASC,
            iv.id ASC
        """,
        params,
    ).fetchall()
    return [dict(row) for row in rows]


def update_intervention_status(
    conn: sqlite3.Connection,
    intervention_id: str,
    status: str,
    assigned_unit: Optional[str] = None,
    assigned_officer_id: Optional[str] = None,
    due_date: Optional[str] = None,
    notes: Optional[str] = None,
    changed_by_user: Optional[Dict[str, Any]] = None,
) -> Optional[Dict[str, Any]]:
    """Persist an intervention status/assignment update and append a history record."""
    validated_status = validate_status(status)
    existing = conn.execute(
        "SELECT id, status, assigned_unit, assigned_officer_id, due_date, COALESCE(notes, '') AS notes FROM interventions WHERE id = ?",
        (intervention_id,),
    ).fetchone()
    if existing is None:
        return None

    next_unit = existing["assigned_unit"] if assigned_unit is None else assigned_unit.strip()
    next_officer = existing["assigned_officer_id"]
    if assigned_officer_id is not None:
        if assigned_officer_id == "":
            next_officer = None
        else:
            officer = conn.execute(
                "SELECT id, role, is_active FROM users WHERE id = ?",
                (assigned_officer_id,),
            ).fetchone()
            if officer is None:
                raise ValueError(f"Assigned officer '{assigned_officer_id}' not found.")
            if officer["role"] not in ("officer", "admin"):
                raise ValueError("Interventions can only be assigned to a Municipal Officer or Admin.")
            if not bool(officer["is_active"]):
                raise ValueError("Cannot assign an intervention to an inactive account.")
            next_officer = assigned_officer_id

    next_due = existing["due_date"] if due_date is None else (due_date.strip() or None)
    next_notes = existing["notes"] if notes is None else notes.strip()
    now_iso = datetime.now(timezone.utc).isoformat()

    conn.execute(
        """
        UPDATE interventions
        SET status = ?,
            assigned_unit = ?,
            assigned_officer_id = ?,
            due_date = ?,
            notes = ?,
            updated_at = ?
        WHERE id = ?
        """,
        (validated_status, next_unit, next_officer, next_due, next_notes, now_iso, intervention_id),
    )

    history_note = notes.strip() if notes else (
        f"Status updated from {existing['status']} to {validated_status}."
    )
    record_intervention_history(
        conn,
        intervention_id=intervention_id,
        previous_status=existing["status"],
        new_status=validated_status,
        changed_by_user=changed_by_user,
        notes=history_note,
    )

    return _fetch_intervention_row(conn, intervention_id)
