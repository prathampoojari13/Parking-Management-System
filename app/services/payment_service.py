"""Business logic for payment recording and status tracking."""

from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.exceptions import (
    BusinessValidationError,
    ConflictError,
    DatabaseOperationError,
    NotFoundError,
    PaymentError,
)
from app.models.enums import PaymentStatus, SessionStatus
from app.models.parking_session import ParkingSession
from app.models.payment import Payment
from app.models.vehicle import Vehicle
from app.schemas.payment import PaymentCreateRequest, PaymentFailRequest


def process_payment(db: Session, payload: PaymentCreateRequest) -> Payment:
    """Complete payment for a completed parking session using backend-calculated fee."""
    try:
        session_obj = db.get(ParkingSession, payload.session_id)
        if session_obj is None:
            raise NotFoundError(f"Parking session {payload.session_id} not found.")

        if session_obj.status != SessionStatus.COMPLETED or session_obj.calculated_fee is None:
            raise PaymentError(
                "Payment can only be processed for a completed parking session."
            )

        paid_existing = db.scalar(
            select(Payment).where(
                Payment.session_id == session_obj.id,
                Payment.status == PaymentStatus.PAID,
            )
        )
        if paid_existing is not None:
            raise ConflictError(
                f"Parking session {session_obj.id} has already been paid.",
                error_code="ALREADY_PAID",
            )

        pending_payment = db.scalar(
            select(Payment).where(
                Payment.session_id == session_obj.id,
                Payment.status == PaymentStatus.PENDING,
            )
        )
        txn_ref = payload.transaction_reference or f"TXN-{uuid4().hex[:12].upper()}"

        if pending_payment is not None:
            pending_payment.amount = session_obj.calculated_fee
            pending_payment.payment_method = payload.payment_method
            pending_payment.status = PaymentStatus.PAID
            pending_payment.transaction_reference = txn_ref
            pending_payment.paid_at = utc_now()
            pending_payment.failure_reason = None
            payment = pending_payment
        else:
            payment = Payment(
                session_id=session_obj.id,
                amount=session_obj.calculated_fee,
                payment_method=payload.payment_method,
                status=PaymentStatus.PAID,
                transaction_reference=txn_ref,
                paid_at=utc_now(),
            )
            db.add(payment)

        db.commit()
    except (NotFoundError, PaymentError, ConflictError, BusinessValidationError):
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "Duplicate transaction reference or payment conflict.",
            error_code="PAYMENT_CONFLICT",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise DatabaseOperationError("Failed to process payment.") from exc

    db.refresh(payment)
    return payment


def record_payment_failure(db: Session, payload: PaymentFailRequest) -> Payment:
    """Record a failed payment attempt without marking the session as paid."""
    try:
        session_obj = db.get(ParkingSession, payload.session_id)
        if session_obj is None:
            raise NotFoundError(f"Parking session {payload.session_id} not found.")

        if session_obj.status != SessionStatus.COMPLETED or session_obj.calculated_fee is None:
            raise PaymentError(
                "Payment failure can only be recorded for a completed parking session."
            )

        paid_existing = db.scalar(
            select(Payment).where(
                Payment.session_id == session_obj.id,
                Payment.status == PaymentStatus.PAID,
            )
        )
        if paid_existing is not None:
            raise ConflictError(
                f"Parking session {session_obj.id} is already paid.",
                error_code="ALREADY_PAID",
            )

        payment = Payment(
            session_id=session_obj.id,
            amount=session_obj.calculated_fee,
            payment_method=payload.payment_method,
            status=PaymentStatus.FAILED,
            transaction_reference=payload.transaction_reference,
            failure_reason=payload.failure_reason,
            paid_at=None,
        )
        db.add(payment)
        db.commit()
    except (NotFoundError, PaymentError, ConflictError):
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise DatabaseOperationError("Failed to record payment failure.") from exc

    db.refresh(payment)
    return payment


def list_payments(
    db: Session,
    session_id: int | None = None,
    status: PaymentStatus | None = None,
    registration_number: str | None = None,
) -> list[Payment]:
    """List payments with optional filters."""
    stmt = select(Payment)
    if registration_number:
        cleaned = registration_number.strip().upper().replace(" ", "").replace("-", "")
        stmt = (
            stmt.join(Payment.session)
            .join(ParkingSession.vehicle)
            .where(Vehicle.registration_number.contains(cleaned))
        )
    if session_id is not None:
        stmt = stmt.where(Payment.session_id == session_id)
    if status is not None:
        stmt = stmt.where(Payment.status == status)

    stmt = stmt.order_by(Payment.created_at.desc())
    return list(db.scalars(stmt).all())
