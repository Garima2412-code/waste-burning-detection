"""CLI command to securely provision the first WasteWatch AI administrator account.

Usage:
    python -m backend.create_admin
    python -m backend.create_admin --name "Admin Name" --email admin@example.com
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys

from backend.database import db_session, init_db
from backend.services.auth_service import AuthError, create_user


def main() -> int:
    parser = argparse.ArgumentParser(description="Create a WasteWatch AI administrator account.")
    parser.add_argument("--name", default=os.getenv("WASTEWATCH_ADMIN_NAME", "").strip())
    parser.add_argument("--email", default=os.getenv("WASTEWATCH_ADMIN_EMAIL", "").strip())
    parser.add_argument(
        "--password-env",
        default="WASTEWATCH_ADMIN_PASSWORD",
        help="Environment variable name holding password (if unset, prompts securely).",
    )
    args = parser.parse_args()

    name = args.name or input("Admin full name: ").strip()
    email = args.email or input("Admin email: ").strip()
    password = os.getenv(args.password_env, "")
    if not password:
        password = getpass.getpass("Admin password (min 8 chars, letter + number): ")
        confirm = getpass.getpass("Confirm password: ")
        if password != confirm:
            print("Error: passwords do not match.", file=sys.stderr)
            return 1

    init_db()
    try:
        with db_session() as conn:
            user = create_user(
                conn,
                name=name,
                email=email,
                password=password,
                role="admin",
                is_active=True,
                allow_admin=True,
            )
    except AuthError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(f"Created admin account: {user['id']} ({user['email']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
