"""Pydantic schemas for parking rates."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import VehicleType


class ParkingRateUpsert(BaseModel):
    """Request schema for creating or updating a vehicle type parking rate."""

    vehicle_type: VehicleType
    base_rate: Decimal = Field(..., ge=0, decimal_places=2, examples=["20.00"])
    base_hours: int = Field(default=1, ge=1, le=24, examples=[1])
    hourly_rate: Decimal = Field(..., ge=0, decimal_places=2, examples=["10.00"])
    daily_max_rate: Decimal | None = Field(default=None, ge=0, decimal_places=2)
    is_active: bool = True


class ParkingRateResponse(BaseModel):
    """Response schema for a parking rate."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_type: VehicleType
    base_rate: Decimal
    base_hours: int
    hourly_rate: Decimal
    daily_max_rate: Decimal | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
