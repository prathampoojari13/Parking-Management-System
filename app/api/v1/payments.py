"""API routes for payments."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import PaymentStatus
from app.schemas.payment import (
    PaymentCreateRequest,
    PaymentFailRequest,
    PaymentResponse,
)
from app.services import payment_service

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post(
    "",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Process payment for a completed parking session",
)
def process_payment(
    payload: PaymentCreateRequest,
    db: Session = Depends(get_db),
) -> PaymentResponse:
    return payment_service.process_payment(db, payload)


@router.post(
    "/fail",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a failed payment attempt",
)
def record_payment_failure(
    payload: PaymentFailRequest,
    db: Session = Depends(get_db),
) -> PaymentResponse:
    return payment_service.record_payment_failure(db, payload)


@router.get(
    "",
    response_model=list[PaymentResponse],
    summary="List payment records",
)
def list_payments(
    session_id: int | None = Query(default=None, ge=1),
    payment_status: PaymentStatus | None = Query(default=None, alias="status"),
    registration_number: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[PaymentResponse]:
    return payment_service.list_payments(
        db,
        session_id=session_id,
        status=payment_status,
        registration_number=registration_number,
    )
