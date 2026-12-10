"""Pydantic schemas for parking slots."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import SlotStatus, VehicleType
from app.schemas.common import normalize_slot_number


class ParkingSlotCreate(BaseModel):
    """Request schema for creating a parking slot."""

    slot_number: str = Field(..., min_length=1, max_length=32, examples=["A-101"])
    floor: str = Field(default="G", min_length=1, max_length=32, examples=["1"])
    vehicle_type: VehicleType
    is_active: bool = True

    @field_validator("slot_number")
    @classmethod
    def validate_slot_number(cls, v: str) -> str:
        return normalize_slot_number(v)

    @field_validator("floor")
    @classmethod
    def validate_floor(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Floor cannot be empty.")
        return cleaned


class ParkingSlotUpdate(BaseModel):
    """Request schema for updating a parking slot."""

    floor: str | None = Field(default=None, min_length=1, max_length=32)
    vehicle_type: VehicleType | None = None
    status: SlotStatus | None = None
    is_active: bool | None = None


class ParkingSlotResponse(BaseModel):
    """Response schema for a parking slot."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    slot_number: str
    floor: str
    vehicle_type: VehicleType
    status: SlotStatus
    is_active: bool
    created_at: datetime
    updated_at: datetime
