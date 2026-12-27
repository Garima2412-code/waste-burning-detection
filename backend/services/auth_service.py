"""Authentication, password hashing (scrypt), JWT (HS256), and user management service."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from backend import config

VALID_ROLES = ("admin", "operator", "officer")
PUBLIC_ROLES = ("operator", "officer")
_EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")

_SCRYPT_N = 16384
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32


class AuthError(Exception):
    """Domain error with an HTTP status code."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def normalize_email(email: str) -> str:
    return str(email or "").strip().lower()


def validate_email_format(email: str) -> str:
    normalized = normalize_email(email)
    if not normalized or not _EMAIL_RE.match(normalized):
        raise AuthError("Please enter a valid email address.", status_code=400)
    return normalized


def validate_password_strength(password: str) -> str:
    raw = str(password or "")
    if len(raw) < 8:
        raise AuthError("Password must be at least 8 characters long.", status_code=400)
    if not any(ch.isalpha() for ch in raw) or not any(ch.isdigit() for ch in raw):
        raise AuthError(
            "Password must contain at least one letter and one number.",
            status_code=400,
        )
    return raw


def hash_password(password: str) -> str:
    """Hash a password with random salt using memory-hard scrypt (stdlib OpenSSL)."""
    salt = os.urandom(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )
    salt_b64 = base64.urlsafe_b64encode(salt).decode("ascii")
    hash_b64 = base64.urlsafe_b64encode(digest).decode("ascii")
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt_b64}${hash_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored scrypt password hash."""
    try:
        parts = str(stored_hash).split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = base64.urlsafe_b64decode(parts[4].encode("ascii"))
        expected = base64.urlsafe_b64decode(parts[5].encode("ascii"))
        computed = hashlib.scrypt(
            str(password).encode("utf-8"),
            salt=salt,
            n=n,
            r=r,
            p=p,
            dklen=len(expected),
        )
        return hmac.compare_digest(computed, expected)
    except (ValueError, TypeError):
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


def create_access_token(user: Dict[str, Any]) -> Tuple[str, str]:
    """Create a signed HS256 JWT token and return (token, expires_at_iso)."""
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=config.JWT_EXPIRE_MINUTES)
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "role": user["role"],
        "iss": config.JWT_ISSUER,
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
        "jti": uuid.uuid4().hex,
    }
    signing_input = (
        f"{_b64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
        f"{_b64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
    )
    signature = hmac.new(
        config.get_jwt_secret().encode("utf-8"),
        signing_input.encode("ascii"),
        hashlib.sha256,
    ).digest()
    token = f"{signing_input}.{_b64url_encode(signature)}"
    return token, expires.isoformat()


def decode_access_token(token: str) -> Dict[str, Any]:
    """Verify HS256 signature, issuer, and expiration; return decoded claims."""
    try:
        segments = str(token or "").split(".")
        if len(segments) != 3:
            raise AuthError("Malformed authentication token.", status_code=401)
        header_b64, payload_b64, sig_b64 = segments
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if header.get("alg") != "HS256" or header.get("typ") != "JWT":
            raise AuthError("Unsupported token algorithm.", status_code=401)

        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            config.get_jwt_secret().encode("utf-8"),
            signing_input,
            hashlib.sha256,
        ).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            raise AuthError("Invalid authentication token signature.", status_code=401)

        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if payload.get("iss") != config.JWT_ISSUER:
            raise AuthError("Invalid token issuer.", status_code=401)

        exp = payload.get("exp")
        if exp is None or int(datetime.now(timezone.utc).timestamp()) >= int(exp):
            raise AuthError("Session expired. Please sign in again.", status_code=401)

        if not payload.get("sub"):
            raise AuthError("Invalid token subject.", status_code=401)
        return payload
    except AuthError:
        raise
    except Exception as exc:
        raise AuthError("Invalid authentication token.", status_code=401) from exc


def serialize_user(row: sqlite3.Row | Dict[str, Any]) -> Dict[str, Any]:
    """Convert a database user row into a safe public dictionary without password hash."""
    r = dict(row)
    return {
        "id": r["id"],
        "name": r["name"],
        "email": r["email"],
        "role": r["role"],
        "is_active": bool(r["is_active"]),
        "created_at": r["created_at"],
        "updated_at": r.get("updated_at"),
    }


def get_user_by_id(conn: sqlite3.Connection, user_id: str) -> Optional[Dict[str, Any]]:
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return dict(row) if row else None


def get_user_by_email(conn: sqlite3.Connection, email: str) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        "SELECT * FROM users WHERE LOWER(email) = ?",
        (normalize_email(email),),
    ).fetchone()
    return dict(row) if row else None


def create_user(
    conn: sqlite3.Connection,
    *,
    name: str,
    email: str,
    password: str,
    role: str = "operator",
    is_active: bool = True,
    allow_admin: bool = False,
) -> Dict[str, Any]:
    """Validate and insert a new user account with a hashed password."""
    clean_name = str(name or "").strip()
    if len(clean_name) < 2:
        raise AuthError("Full name must be at least 2 characters.", status_code=400)

    clean_email = validate_email_format(email)
    validate_password_strength(password)

    clean_role = str(role or "").strip().lower()
    if clean_role not in VALID_ROLES:
        raise AuthError(
            f"Invalid role '{role}'. Allowed roles: {', '.join(VALID_ROLES)}.",
            status_code=400,
        )
    if clean_role == "admin" and not allow_admin:
        raise AuthError(
            "Administrator accounts cannot be created through public registration.",
            status_code=403,
        )

    existing = get_user_by_email(conn, clean_email)
    if existing is not None:
        raise AuthError("An account with this email already exists.", status_code=409)

    now_iso = datetime.now(timezone.utc).isoformat()
    user_id = f"USR-{uuid.uuid4().hex[:10].upper()}"
    hashed = hash_password(password)

    conn.execute(
        """
        INSERT INTO users (id, name, email, hashed_password, role, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (user_id, clean_name, clean_email, hashed, clean_role, 1 if is_active else 0, now_iso, now_iso),
    )
    created = get_user_by_id(conn, user_id)
    assert created is not None
    return serialize_user(created)


def authenticate_user(conn: sqlite3.Connection, *, email: str, password: str) -> Dict[str, Any]:
    """Verify credentials and active state; return safe user dict."""
    clean_email = normalize_email(email)
    if not clean_email or not password:
        raise AuthError("Email and password are required.", status_code=400)

    user = get_user_by_email(conn, clean_email)
    if user is None or not verify_password(password, user["hashed_password"]):
        raise AuthError("Invalid email or password.", status_code=401)

    if not bool(user["is_active"]):
        raise AuthError(
            "This account has been deactivated. Contact an administrator.",
            status_code=403,
        )

    return serialize_user(user)


def list_users(
    conn: sqlite3.Connection,
    *,
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
) -> List[Dict[str, Any]]:
    clauses: List[str] = []
    params: List[Any] = []

    if search and search.strip():
        q = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(id) LIKE ?)")
        params.extend([q, q, q])

    if role and role.lower() != "all":
        clauses.append("LOWER(role) = ?")
        params.append(role.strip().lower())

    if is_active is not None:
        clauses.append("is_active = ?")
        params.append(1 if is_active else 0)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = conn.execute(
        f"SELECT * FROM users {where_sql} ORDER BY created_at DESC",
        params,
    ).fetchall()
    return [serialize_user(r) for r in rows]


def update_user_admin(
    conn: sqlite3.Connection,
    *,
    target_user_id: str,
    acting_admin_id: str,
    name: Optional[str] = None,
    email: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    password: Optional[str] = None,
) -> Dict[str, Any]:
    """Update user fields safely while preventing self-lockout or removing the last active admin."""
    target = get_user_by_id(conn, target_user_id)
    if target is None:
        raise AuthError(f"User '{target_user_id}' not found.", status_code=404)

    next_name = target["name"]
    if name is not None:
        cleaned = name.strip()
        if len(cleaned) < 2:
            raise AuthError("Full name must be at least 2 characters.", status_code=400)
        next_name = cleaned

    next_email = target["email"]
    if email is not None:
        cleaned_email = validate_email_format(email)
        conflict = conn.execute(
            "SELECT id FROM users WHERE LOWER(email) = ? AND id != ?",
            (cleaned_email, target_user_id),
        ).fetchone()
        if conflict is not None:
            raise AuthError("Another user already uses this email address.", status_code=409)
        next_email = cleaned_email

    next_role = target["role"]
    if role is not None:
        cleaned_role = role.strip().lower()
        if cleaned_role not in VALID_ROLES:
            raise AuthError(f"Invalid role '{role}'.", status_code=400)
        next_role = cleaned_role

    next_active = bool(target["is_active"]) if is_active is None else bool(is_active)

    # Protect against locking out the current admin or removing the last active administrator.
    if target_user_id == acting_admin_id:
        if not next_active:
            raise AuthError("You cannot deactivate your own administrator account.", status_code=400)
        if next_role != "admin":
            raise AuthError("You cannot remove administrator privileges from your own account.", status_code=400)

    if target["role"] == "admin" and bool(target["is_active"]) and (next_role != "admin" or not next_active):
        active_admins = conn.execute(
            "SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin' AND is_active = 1"
        ).fetchone()["cnt"]
        if active_admins <= 1:
            raise AuthError(
                "At least one active administrator account must remain in the system.",
                status_code=400,
            )

    next_hash = target["hashed_password"]
    if password is not None:
        validate_password_strength(password)
        next_hash = hash_password(password)

    now_iso = datetime.now(timezone.utc).isoformat()
    conn.execute(
        """
        UPDATE users
        SET name = ?, email = ?, role = ?, is_active = ?, hashed_password = ?, updated_at = ?
        WHERE id = ?
        """,
        (next_name, next_email, next_role, 1 if next_active else 0, next_hash, now_iso, target_user_id),
    )
    updated = get_user_by_id(conn, target_user_id)
    assert updated is not None
    return serialize_user(updated)


def bootstrap_admin_from_env(conn: sqlite3.Connection) -> Optional[Dict[str, Any]]:
    """Provision an initial admin account strictly from env vars if configured and absent."""
    email = config.BOOTSTRAP_ADMIN_EMAIL
    password = config.BOOTSTRAP_ADMIN_PASSWORD
    name = config.BOOTSTRAP_ADMIN_NAME or "System Administrator"

    if not email or not password:
        return None

    existing = get_user_by_email(conn, email)
    if existing is not None:
        return None

    return create_user(
        conn,
        name=name,
        email=email,
        password=password,
        role="admin",
        is_active=True,
        allow_admin=True,
    )
