"""FastAPI application entrypoint for WasteWatch AI."""

from __future__ import annotations

import mimetypes
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend import config
from backend.database import db_session, init_db
from backend.routes import (
    admin,
    auth,
    dashboard,
    detect,
    health,
    hotspots,
    incidents,
    interventions,
)
from backend.services.auth_service import bootstrap_admin_from_env

# Windows registries often omit .webp, causing StaticFiles to serve application/octet-stream.
mimetypes.add_type("image/webp", ".webp")


def _bootstrap_storage_and_admin() -> None:
    config.ensure_directories()
    init_db()
    with db_session() as conn:
        bootstrap_admin_from_env(conn)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure storage directories, SQLite schema, and optional env-based admin exist at startup."""
    _bootstrap_storage_and_admin()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    _bootstrap_storage_and_admin()

    app = FastAPI(
        title="WasteWatch AI Backend",
        version="1.1.0",
        description="Authenticated WasteWatch AI API with RBAC, detection, hotspots, and interventions.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.mount("/media", StaticFiles(directory=str(config.MEDIA_DIR)), name="media")

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(admin.router)
    app.include_router(dashboard.router)
    app.include_router(incidents.router)
    app.include_router(hotspots.router)
    app.include_router(interventions.router)
    app.include_router(detect.router)

    return app


app = create_app()
