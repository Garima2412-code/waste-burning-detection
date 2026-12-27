"""Pydantic request and response schemas matching the frontend API contract."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field

InterventionStatus = Literal["pending", "in_progress", "completed"]
UserRole = Literal["admin", "operator", "officer"]
PublicRegisterRole = Literal["operator", "officer"]


class RegisterRequest(BaseModel):
    """Public self-registration payload — intentionally excludes the admin role."""

    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    role: PublicRegisterRole = "operator"


class LoginRequest(BaseModel):
    """Credentials payload for POST /auth/login."""

    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class UserPublic(BaseModel):
    """Safe user representation — never includes hashed_password."""

    id: str
    name: str
    email: str
    role: UserRole
    is_active: bool
    created_at: str
    updated_at: Optional[str] = None


class AuthTokenResponse(BaseModel):
    """Response returned by POST /auth/login and POST /auth/register."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_at: str
    user: UserPublic


class AdminUserCreate(BaseModel):
    """Admin-only payload to create a user account with any role."""

    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = "operator"
    is_active: bool = True


class AdminUserUpdate(BaseModel):
    """Admin-only payload to edit user details, role, active state, or reset password."""

    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[str] = Field(default=None, min_length=5, max_length=254)
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)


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
    reported_by: Optional[str] = None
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
    owner_id: Optional[str] = None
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


class InterventionCreate(BaseModel):
    """Payload for officers/admins to create and assign an intervention."""

    title: str = Field(..., min_length=3, max_length=180)
    hotspot_id: str = Field(..., min_length=1)
    incident_id: Optional[str] = None
    priority: Literal["low", "normal", "moderate", "high", "critical"] = "moderate"
    assigned_unit: str = Field(default="Municipal Field Response Team", max_length=140)
    assigned_officer_id: Optional[str] = None
    due_date: Optional[str] = None
    recommendation: str = Field(..., min_length=5, max_length=1500)
    estimated_impact: str = ""
    notes: str = ""


class InterventionUpdate(BaseModel):
    """Payload for PATCH /interventions/{id}."""

    status: InterventionStatus
    assigned_unit: Optional[str] = None
    assigned_officer_id: Optional[str] = None
    due_date: Optional[str] = None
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
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    notes: str = ""
    due_date: Optional[str] = None
    recommendation: str
    estimated_impact: str
    updated_at: str
