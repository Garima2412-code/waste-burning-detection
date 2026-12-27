"""Admin-only user management and system administration routes."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from backend.auth import require_admin
from backend.database import db_session
from backend.schemas import AdminUserCreate, AdminUserUpdate
from backend.services.auth_service import (
    AuthError,
    create_user,
    get_user_by_id,
    list_users,
    serialize_user,
    update_user_admin,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users")
def admin_list_users(
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    _admin: Dict[str, Any] = Depends(require_admin),
) -> List[Dict[str, Any]]:
    """List registered user accounts with optional search, role, and active filters."""
    with db_session() as conn:
        return list_users(conn, search=search, role=role, is_active=is_active)


@router.post("/users", status_code=201)
def admin_create_user(
    payload: AdminUserCreate,
    _admin: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Create a user account with any role (Admin only)."""
    try:
        with db_session() as conn:
            return create_user(
                conn,
                name=payload.name,
                email=payload.email,
                password=payload.password,
                role=payload.role,
                is_active=payload.is_active,
                allow_admin=True,
            )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@router.get("/users/{user_id}")
def admin_get_user(
    user_id: str,
    _admin: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Fetch a single user account by ID (Admin only)."""
    with db_session() as conn:
        row = get_user_by_id(conn, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"User '{user_id}' not found.")
    return serialize_user(row)


@router.patch("/users/{user_id}")
def admin_update_user(
    user_id: str,
    payload: AdminUserUpdate,
    admin: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Update user details, role, active state, or password (Admin only)."""
    try:
        with db_session() as conn:
            return update_user_admin(
                conn,
                target_user_id=user_id,
                acting_admin_id=admin["id"],
                name=payload.name,
                email=payload.email,
                role=payload.role,
                is_active=payload.is_active,
                password=payload.password,
            )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
