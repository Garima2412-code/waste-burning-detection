"""SQLite persistence layer for WasteWatch AI."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from backend import config


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    """Return a configured SQLite connection with row dictionary access."""
    target = db_path or config.DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    """Context manager that commits on success and rolls back on error."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path | None = None) -> None:
    """Initialize database tables if they do not already exist."""
    config.ensure_directories()
    with db_session(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS incidents (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                location TEXT DEFAULT '',
                zone TEXT DEFAULT '',
                latitude REAL,
                longitude REAL,
                timestamp TEXT NOT NULL,
                detection_type TEXT NOT NULL,
                confidence REAL NOT NULL,
                risk_level TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                hotspot_id TEXT,
                reported_by TEXT DEFAULT 'AI Detection Pipeline',
                notes TEXT DEFAULT '',
                image_url TEXT,
                annotated_image_url TEXT,
                image_hash TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS hotspots (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                zone TEXT DEFAULT '',
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                radius_meters REAL NOT NULL,
                incident_count INTEGER NOT NULL,
                avg_confidence REAL NOT NULL,
                severity_score REAL NOT NULL,
                frequency_score REAL NOT NULL,
                risk_level TEXT NOT NULL,
                risk_category TEXT NOT NULL,
                dominant_type TEXT NOT NULL,
                trend TEXT DEFAULT '0%',
                description TEXT DEFAULT '',
                recommendation TEXT DEFAULT '',
                last_detected TEXT,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS interventions (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                hotspot_id TEXT NOT NULL,
                hotspot_name TEXT NOT NULL,
                incident_id TEXT,
                priority TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                assigned_unit TEXT DEFAULT 'Municipal Field Response Team',
                due_date TEXT,
                recommendation TEXT NOT NULL,
                estimated_impact TEXT DEFAULT '',
                updated_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS detections (
                id TEXT PRIMARY KEY,
                image_hash TEXT NOT NULL,
                original_image_url TEXT NOT NULL,
                annotated_image_url TEXT NOT NULL,
                detected INTEGER NOT NULL,
                label TEXT NOT NULL,
                confidence REAL NOT NULL,
                risk_level TEXT NOT NULL,
                detections_json TEXT NOT NULL,
                latitude REAL,
                longitude REAL,
                timestamp TEXT NOT NULL,
                incident_id TEXT,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_incidents_hotspot ON incidents(hotspot_id);
            CREATE INDEX IF NOT EXISTS idx_incidents_timestamp ON incidents(timestamp);
            CREATE INDEX IF NOT EXISTS idx_interventions_hotspot ON interventions(hotspot_id);
            CREATE INDEX IF NOT EXISTS idx_interventions_status ON interventions(status);
            CREATE INDEX IF NOT EXISTS idx_detections_hash ON detections(image_hash);
            """
        )
