"""Reusable FastAPI authentication and role-based authorization dependencies."""

from __future__ import annotations

from typing import Any, Callable, Dict

from fastapi import Depends, Header, HTTPException

from backend.database import db_session
from backend.services.auth_service import (
    AuthError,
    decode_access_token,
    get_user_by_id,
    serialize_user,
)


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Provide a valid Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    parts = authorization.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=401,
            detail="Invalid Authorization header format. Expected 'Bearer <token>'.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return parts[1].strip()


def get_current_user(authorization: str | None = Header(default=None)) -> Dict[str, Any]:
    """Validate Bearer JWT token and load the verified active user from SQLite."""
    token = _extract_bearer_token(authorization)
    try:
        claims = decode_access_token(token)
    except AuthError as exc:
        raise HTTPException(
            status_code=401,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    with db_session() as conn:
        user_row = get_user_by_id(conn, str(claims["sub"]))

    if user_row is None:
        raise HTTPException(
            status_code=401,
            detail="Authenticated user no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not bool(user_row["is_active"]):
        raise HTTPException(
            status_code=401,
            detail="This account has been deactivated.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return serialize_user(user_row)


def require_roles(*allowed_roles: str) -> Callable[..., Dict[str, Any]]:
    """Factory dependency enforcing that the authenticated user holds one of allowed_roles."""

    normalized = {r.strip().lower() for r in allowed_roles}

    def _dependency(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if str(current_user.get("role", "")).lower() not in normalized:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this resource.",
            )
        return current_user

    return _dependency


require_admin = require_roles("admin")
require_operator = require_roles("operator", "admin")
require_officer = require_roles("officer", "admin")
require_authenticated = get_current_user
