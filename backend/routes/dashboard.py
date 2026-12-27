"""Dashboard statistics endpoint with role-aware metrics from live SQLite records."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends

from backend.auth import get_current_user
from backend.database import db_session
from backend.services.interventions import list_interventions

router = APIRouter(tags=["dashboard"])


def _build_activity_series(incidents: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    today = datetime.now(timezone.utc).date()
    by_day: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for inc in incidents:
        ts = str(inc.get("timestamp", ""))
        day_key = ts[:10] if len(ts) >= 10 else ""
        if day_key:
            by_day[day_key].append(inc)

    def series_for_days(num_days: int) -> List[Dict[str, Any]]:
        points: List[Dict[str, Any]] = []
        for offset in range(num_days - 1, -1, -1):
            d = today - timedelta(days=offset)
            key = d.isoformat()
            matches = by_day.get(key, [])
            points.append(
                {
                    "date": d.strftime("%d %b"),
                    "incidents": len(matches),
                    "critical": sum(
                        1
                        for m in matches
                        if str(m.get("risk_level", "")).lower() in {"high", "critical"}
                    ),
                    "resolved": sum(1 for m in matches if m.get("status") == "resolved"),
                }
            )
        return points

    return {
        "7d": series_for_days(7),
        "14d": series_for_days(14),
        "30d": series_for_days(30),
    }


@router.get("/dashboard/stats")
def get_dashboard_stats(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return aggregated counts, activity series, recent incidents, and role-scoped metrics."""
    role = current_user.get("role", "operator")
    user_id = current_user.get("id")

    with db_session() as conn:
        incidents = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM incidents ORDER BY timestamp DESC, created_at DESC"
            ).fetchall()
        ]
        hotspots = [dict(r) for r in conn.execute("SELECT * FROM hotspots").fetchall()]
        interventions = list_interventions(conn)

        user_stats: Dict[str, Any] = {}
        if role == "admin":
            user_rows = conn.execute(
                "SELECT role, is_active FROM users"
            ).fetchall()
            user_stats = {
                "total_users": len(user_rows),
                "active_users": sum(1 for u in user_rows if bool(u["is_active"])),
                "users_by_role": {
                    "admin": sum(1 for u in user_rows if u["role"] == "admin"),
                    "operator": sum(1 for u in user_rows if u["role"] == "operator"),
                    "officer": sum(1 for u in user_rows if u["role"] == "officer"),
                },
            }

    active_incidents = [i for i in incidents if i.get("status") == "active"]
    critical_incidents = [
        i
        for i in active_incidents
        if str(i.get("risk_level", "")).lower() in {"high", "critical"}
    ]
    resolved_count = sum(1 for i in incidents if i.get("status") == "resolved")
    critical_hotspots = [
        h
        for h in hotspots
        if str(h.get("risk_level", "")).lower() in {"high", "critical"}
    ]
    pending_iv = [i for i in interventions if i.get("status") == "pending"]
    in_progress_iv = [i for i in interventions if i.get("status") == "in_progress"]
    completed_iv = [i for i in interventions if i.get("status") == "completed"]

    avg_conf = (
        round(sum(float(i.get("confidence", 0.0) or 0.0) for i in incidents) / len(incidents), 3)
        if incidents
        else None
    )

    my_incidents = [i for i in incidents if i.get("owner_id") == user_id]
    my_active = [i for i in my_incidents if i.get("status") == "active"]
    my_resolved = [i for i in my_incidents if i.get("status") == "resolved"]

    priority_interventions = (
        [i for i in interventions if i.get("status") != "completed"][:4]
        if role in ("admin", "officer")
        else []
    )

    return {
        "total_incidents": len(incidents),
        "total_incidents_delta": f"{len(active_incidents)} active · {resolved_count} resolved",
        "active_incidents": len(active_incidents),
        "critical_incidents": len(critical_incidents),
        "identified_hotspots": len(hotspots),
        "critical_hotspots": len(critical_hotspots),
        "total_interventions": len(interventions),
        "pending_interventions": len(pending_iv),
        "in_progress_interventions": len(in_progress_iv),
        "completed_interventions": len(completed_iv),
        "resolved_last_7d": resolved_count,
        "avg_detection_confidence": avg_conf,
        "my_incidents_count": len(my_incidents),
        "my_active_incidents_count": len(my_active),
        "my_resolved_incidents_count": len(my_resolved),
        "activity_series": _build_activity_series(incidents),
        "recent_incidents": incidents[:6],
        "my_recent_incidents": my_incidents[:6],
        "priority_interventions": priority_interventions,
        **user_stats,
    }
