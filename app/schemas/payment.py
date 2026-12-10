"""Pydantic schemas for payments."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PaymentMethod, PaymentStatus


class PaymentCreateRequest(BaseModel):
    """Request schema for recording a payment for a completed parking session."""

    session_id: int = Field(..., ge=1)
    payment_method: PaymentMethod = PaymentMethod.CASH
    transaction_reference: str | None = Field(default=None, max_length=100)


class PaymentFailRequest(BaseModel):
    """Request schema for recording a failed payment attempt."""

    session_id: int = Field(..., ge=1)
    payment_method: PaymentMethod = PaymentMethod.ONLINE
    failure_reason: str = Field(..., min_length=1, max_length=255)
    transaction_reference: str | None = Field(default=None, max_length=100)


class PaymentResponse(BaseModel):
    """Response schema for a payment."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int
    amount: Decimal
    payment_method: PaymentMethod
    status: PaymentStatus
    transaction_reference: str | None
    paid_at: datetime | None
    failure_reason: str | None
    created_at: datetime
    updated_at: datetime
