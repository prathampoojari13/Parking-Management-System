"""Pydantic schemas for parking entry, exit, and sessions."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import PaymentMethod, PaymentStatus, SessionStatus, VehicleType
from app.schemas.common import normalize_registration_number


class ParkingEntryRequest(BaseModel):
    """Request schema for vehicle parking entry."""

    registration_number: str = Field(..., min_length=3, max_length=32, examples=["MH12AB1234"])
    vehicle_type: VehicleType | None = None
    slot_id: int | None = Field(default=None, ge=1)
    owner_name: str | None = Field(default=None, max_length=120)
    owner_phone: str | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("registration_number")
    @classmethod
    def validate_registration(cls, v: str) -> str:
        return normalize_registration_number(v)


class ParkingExitRequest(BaseModel):
    """Request schema for vehicle parking exit."""

    session_id: int | None = Field(default=None, ge=1)
    registration_number: str | None = Field(default=None, min_length=3, max_length=32)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("registration_number")
    @classmethod
    def validate_registration(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return normalize_registration_number(v)

    @model_validator(mode="after")
    def check_identifier_present(self) -> "ParkingExitRequest":
        if self.session_id is None and self.registration_number is None:
            raise ValueError("Either 'session_id' or 'registration_number' must be provided.")
        return self


class VehicleSummary(BaseModel):
    """Embedded vehicle summary for session responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    registration_number: str
    vehicle_type: VehicleType
    owner_name: str | None


class SlotSummary(BaseModel):
    """Embedded slot summary for session responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    slot_number: str
    floor: str
    vehicle_type: VehicleType


class PaymentSummary(BaseModel):
    """Embedded payment summary for session responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentStatus
    transaction_reference: str | None
    paid_at: datetime | None


class ParkingSessionResponse(BaseModel):
    """Response schema for a parking session."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_id: int
    slot_id: int
    entry_time: datetime
    exit_time: datetime | None
    status: SessionStatus
    duration_minutes: int | None
    calculated_fee: Decimal | None
    notes: str | None
    vehicle: VehicleSummary
    slot: SlotSummary
    payments: list[PaymentSummary] = []
    created_at: datetime
    updated_at: datetime


class ParkingExitPreviewResponse(BaseModel):
    """Read-only exit preview calculated by the backend before confirming exit."""

    session_id: int
    registration_number: str
    vehicle_type: VehicleType
    slot_id: int
    slot_number: str
    floor: str
    entry_time: datetime
    preview_time: datetime
    duration_minutes: int
    estimated_fee: Decimal
