"""Interventions endpoints protected for Municipal Officers and Administrators."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.auth import require_officer
from backend.database import db_session
from backend.schemas import InterventionCreate, InterventionUpdate
from backend.services.interventions import (
    create_intervention,
    list_intervention_history,
    list_interventions,
    update_intervention_status,
    validate_status,
)

router = APIRouter(tags=["interventions"])


@router.get("/interventions/officers")
def get_assignable_officers(
    _user: Dict[str, Any] = Depends(require_officer),
) -> List[Dict[str, Any]]:
    """Return active Municipal Officers and Admins eligible for intervention assignment."""
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, name, email, role
            FROM users
            WHERE role IN ('officer', 'admin') AND is_active = 1
            ORDER BY role ASC, name ASC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/interventions")
def get_interventions(
    status: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    hotspot_id: Optional[str] = Query(default=None),
    _user: Dict[str, Any] = Depends(require_officer),
) -> List[Dict[str, Any]]:
    """List interventions with optional status, priority, and hotspot filters."""
    try:
        with db_session() as conn:
            return list_interventions(
                conn,
                status=status,
                priority=priority,
                hotspot_id=hotspot_id,
            )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/interventions", status_code=201)
def post_intervention(
    payload: InterventionCreate,
    current_user: Dict[str, Any] = Depends(require_officer),
) -> Dict[str, Any]:
    """Create and assign a new intervention linked to a hotspot."""
    try:
        with db_session() as conn:
            return create_intervention(
                conn,
                title=payload.title,
                hotspot_id=payload.hotspot_id,
                priority=payload.priority,
                recommendation=payload.recommendation,
                assigned_unit=payload.assigned_unit,
                assigned_officer_id=payload.assigned_officer_id,
                incident_id=payload.incident_id,
                due_date=payload.due_date,
                estimated_impact=payload.estimated_impact,
                notes=payload.notes,
                created_by_user=current_user,
            )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.patch("/interventions/{intervention_id}")
def patch_intervention(
    intervention_id: str,
    payload: InterventionUpdate,
    current_user: Dict[str, Any] = Depends(require_officer),
) -> Dict[str, Any]:
    """Update an intervention status/assignment and record history."""
    try:
        validated = validate_status(payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        with db_session() as conn:
            updated = update_intervention_status(
                conn,
                intervention_id=intervention_id,
                status=validated,
                assigned_unit=payload.assigned_unit,
                assigned_officer_id=payload.assigned_officer_id,
                due_date=payload.due_date,
                notes=payload.notes,
                changed_by_user=current_user,
            )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if updated is None:
        raise HTTPException(
            status_code=404,
            detail=f"Intervention '{intervention_id}' not found.",
        )
    return updated


@router.get("/interventions/{intervention_id}/history")
def get_intervention_history(
    intervention_id: str,
    _user: Dict[str, Any] = Depends(require_officer),
) -> List[Dict[str, Any]]:
    """Return the audit history for an intervention record."""
    with db_session() as conn:
        exists = conn.execute(
            "SELECT id FROM interventions WHERE id = ?",
            (intervention_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(
                status_code=404,
                detail=f"Intervention '{intervention_id}' not found.",
            )
        return list_intervention_history(conn, intervention_id)
