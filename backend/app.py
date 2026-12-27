"""FastAPI application entrypoint for WasteWatch AI."""

from __future__ import annotations

import mimetypes
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend import config
from backend.database import init_db
from backend.routes import dashboard, detect, health, hotspots, incidents, interventions

# Windows registries often omit .webp, causing StaticFiles to serve application/octet-stream.
mimetypes.add_type("image/webp", ".webp")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure storage directories and SQLite schema exist at startup."""
    config.ensure_directories()
    init_db()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    config.ensure_directories()
    init_db()

    app = FastAPI(
        title="WasteWatch AI Backend",
        version="1.0.0",
        description="Hotspot analysis, intervention tracking, and waste-burning detection API.",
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
    app.include_router(dashboard.router)
    app.include_router(incidents.router)
    app.include_router(hotspots.router)
    app.include_router(interventions.router)
    app.include_router(detect.router)

    return app


app = create_app()
