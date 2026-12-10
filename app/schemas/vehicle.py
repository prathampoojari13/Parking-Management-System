"""Pydantic schemas for vehicles."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import VehicleType
from app.schemas.common import normalize_registration_number


class VehicleCreate(BaseModel):
    """Request schema for registering a vehicle."""

    registration_number: str = Field(..., min_length=3, max_length=32, examples=["MH12AB1234"])
    vehicle_type: VehicleType
    owner_name: str | None = Field(default=None, max_length=120)
    owner_phone: str | None = Field(default=None, max_length=20)

    @field_validator("registration_number")
    @classmethod
    def validate_registration(cls, v: str) -> str:
        return normalize_registration_number(v)


class VehicleResponse(BaseModel):
    """Response schema for a vehicle."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    registration_number: str
    vehicle_type: VehicleType
    owner_name: str | None
    owner_phone: str | None
    created_at: datetime
    updated_at: datetime
