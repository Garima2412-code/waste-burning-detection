"""Pydantic request and response schemas matching the frontend API contract."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field

InterventionStatus = Literal["pending", "in_progress", "completed"]


class DetectionItem(BaseModel):
    """Single bounding-box detection returned by the inference pipeline."""

    class_name: str = Field(..., alias="class")
    confidence: float
    bbox: List[int]

    model_config = {"populate_by_name": True}


class DetectResponse(BaseModel):
    """Structured response for POST /detect."""

    detected: bool
    label: str
    confidence: float
    risk_level: str
    original_image_url: str
    annotated_image_url: str
    detections: List[DetectionItem]
    incident_id: Optional[str] = None
    hotspot_id: Optional[str] = None
    deduplicated: bool = False
    preprocessed_size: Optional[List[int]] = None


class IncidentCreate(BaseModel):
    """Payload to record a waste-burning incident."""

    title: Optional[str] = None
    location: str = ""
    zone: str = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timestamp: Optional[str] = None
    detection_type: str = "waste_pile_burning"
    confidence: float = Field(ge=0.0, le=1.0, default=0.85)
    risk_level: Optional[str] = None
    status: str = "active"
    reported_by: str = "Manual / API Submission"
    notes: str = ""
    image_url: Optional[str] = None
    annotated_image_url: Optional[str] = None


class IncidentRecord(BaseModel):
    """Incident record returned by GET /incidents."""

    id: str
    title: str
    location: str
    zone: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    timestamp: str
    detection_type: str
    confidence: float
    risk_level: str
    status: str
    hotspot_id: Optional[str] = None
    reported_by: str
    notes: str
    image_url: Optional[str] = None
    annotated_image_url: Optional[str] = None


class HotspotRecord(BaseModel):
    """Hotspot cluster record returned by GET /hotspots."""

    id: str
    name: str
    zone: str
    latitude: float
    longitude: float
    radius_meters: float
    incident_count: int
    avg_confidence: float
    severity_score: float
    frequency_score: float
    risk_level: str
    risk_category: str
    dominant_type: str
    trend: str
    description: str
    recommendation: str
    last_detected: Optional[str] = None
    linked_interventions: int = 0


class InterventionUpdate(BaseModel):
    """Payload for PATCH /interventions/{id}."""

    status: InterventionStatus
    assigned_unit: Optional[str] = None
    notes: Optional[str] = None


class InterventionRecord(BaseModel):
    """Intervention record returned by GET /interventions."""

    id: str
    title: str
    hotspot_id: str
    hotspot_name: str
    incident_id: Optional[str] = None
    priority: str
    status: InterventionStatus
    assigned_unit: str
    due_date: Optional[str] = None
    recommendation: str
    estimated_impact: str
    updated_at: str
