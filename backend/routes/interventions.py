"""Interventions endpoints (Part 3)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query

from backend.database import db_session
from backend.schemas import InterventionUpdate
from backend.services.interventions import (
    list_interventions,
    update_intervention_status,
    validate_status,
)

router = APIRouter(tags=["interventions"])


@router.get("/interventions")
def get_interventions(
    status: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    hotspot_id: Optional[str] = Query(default=None),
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


@router.patch("/interventions/{intervention_id}")
def patch_intervention(
    intervention_id: str,
    payload: InterventionUpdate,
) -> Dict[str, Any]:
    """Update an intervention status (pending, in_progress, completed) with persistence."""
    try:
        validated = validate_status(payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    with db_session() as conn:
        updated = update_intervention_status(
            conn,
            intervention_id=intervention_id,
            status=validated,
            assigned_unit=payload.assigned_unit,
        )

    if updated is None:
        raise HTTPException(
            status_code=404,
            detail=f"Intervention '{intervention_id}' not found.",
        )
    return updated
