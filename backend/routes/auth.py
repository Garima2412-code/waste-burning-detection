"""Authentication routes: register, login, logout, and current session profile."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from backend.auth import get_current_user
from backend.database import db_session
from backend.schemas import LoginRequest, RegisterRequest
from backend.services.auth_service import (
    AuthError,
    authenticate_user,
    create_access_token,
    create_user,
)

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/register", status_code=201)
def register(payload: RegisterRequest) -> Dict[str, Any]:
    """Register a new Operator or Municipal Officer account (Admin blocked)."""
    # Defense-in-depth: Pydantic already restricts role to operator | officer,
    # and allow_admin=False enforces it again in the service layer.
    try:
        with db_session() as conn:
            user = create_user(
                conn,
                name=payload.name,
                email=payload.email,
                password=payload.password,
                role=payload.role,
                is_active=True,
                allow_admin=False,
            )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    token, expires_at = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at,
        "user": user,
    }


@router.post("/login")
def login(payload: LoginRequest) -> Dict[str, Any]:
    """Authenticate an active user and issue a signed HS256 JWT token."""
    try:
        with db_session() as conn:
            user = authenticate_user(
                conn,
                email=payload.email,
                password=payload.password,
            )
    except AuthError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    token, expires_at = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at,
        "user": user,
    }


@router.post("/logout")
def logout(_current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, str]:
    """Acknowledge logout for authenticated sessions (client clears stored JWT)."""
    return {"message": "Signed out successfully."}


@router.get("/me")
def read_me(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Return the verified current user identity."""
    return current_user
