"""Business logic for vehicle entry, exit, slot allocation, and session history."""

import math
from datetime import timezone

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload

from app.core.database import utc_now
from app.core.exceptions import (
    BusinessValidationError,
    CapacityFullError,
    ConflictError,
    DatabaseOperationError,
    NotFoundError,
)
from app.models.enums import PaymentMethod, PaymentStatus, SessionStatus, SlotStatus
from app.models.parking_session import ParkingSession
from app.models.parking_slot import ParkingSlot
from app.models.payment import Payment
from app.models.vehicle import Vehicle
from app.schemas.parking import ParkingEntryRequest, ParkingExitRequest
from app.services.rate_service import calculate_parking_fee, get_active_rate_for_vehicle_type


def _ensure_utc(dt):
    """Ensure a datetime is timezone-aware UTC (handles SQLite naive reads)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _load_session_with_relations(db: Session, session_id: int) -> ParkingSession:
    """Reload a parking session with vehicle, slot, and payments."""
    stmt = (
        select(ParkingSession)
        .options(
            joinedload(ParkingSession.vehicle),
            joinedload(ParkingSession.slot),
            joinedload(ParkingSession.payments),
        )
        .where(ParkingSession.id == session_id)
    )
    session_obj = db.scalars(stmt).unique().first()
    if session_obj is None:
        raise NotFoundError(f"Parking session {session_id} not found.")
    return session_obj


def register_entry(db: Session, payload: ParkingEntryRequest) -> ParkingSession:
    """Register a vehicle entry, allocate an available slot atomically, and create a session."""
    try:
        vehicle = db.scalar(
            select(Vehicle).where(
                Vehicle.registration_number == payload.registration_number
            )
        )

        if vehicle is None:
            if payload.vehicle_type is None:
                raise BusinessValidationError(
                    "vehicle_type is required when entering an unregistered vehicle."
                )
            vehicle = Vehicle(
                registration_number=payload.registration_number,
                vehicle_type=payload.vehicle_type,
                owner_name=payload.owner_name,
                owner_phone=payload.owner_phone,
            )
            db.add(vehicle)
            db.flush()
        elif (
            payload.vehicle_type is not None
            and payload.vehicle_type != vehicle.vehicle_type
        ):
            raise BusinessValidationError(
                f"Vehicle '{vehicle.registration_number}' is registered as "
                f"'{vehicle.vehicle_type.value}', not '{payload.vehicle_type.value}'."
            )

        active_session = db.scalar(
            select(ParkingSession).where(
                ParkingSession.vehicle_id == vehicle.id,
                ParkingSession.status == SessionStatus.ACTIVE,
            )
        )
        if active_session is not None:
            raise ConflictError(
                f"Vehicle '{vehicle.registration_number}' already has an active parking session "
                f"(session_id={active_session.id}).",
                error_code="DUPLICATE_ACTIVE_SESSION",
            )

        # Select either the explicitly requested slot or the next available slot.
        # Use FOR UPDATE SKIP LOCKED on PostgreSQL for safe concurrent allocation.
        if payload.slot_id is not None:
            explicit_stmt = select(ParkingSlot).where(ParkingSlot.id == payload.slot_id)
            if db.bind and db.bind.dialect.name == "postgresql":
                explicit_stmt = explicit_stmt.with_for_update()
            slot = db.scalar(explicit_stmt)
            if slot is None:
                raise NotFoundError(f"Parking slot with id {payload.slot_id} not found.")
            if not slot.is_active or slot.status != SlotStatus.AVAILABLE:
                raise ConflictError(
                    f"Parking slot '{slot.slot_number}' is currently {slot.status.value} and cannot be assigned.",
                    error_code="SLOT_UNAVAILABLE",
                )
            if slot.vehicle_type != vehicle.vehicle_type:
                raise BusinessValidationError(
                    f"Parking slot '{slot.slot_number}' is for '{slot.vehicle_type.value}', "
                    f"not '{vehicle.vehicle_type.value}'."
                )
        else:
            slot_stmt = (
                select(ParkingSlot)
                .where(
                    ParkingSlot.vehicle_type == vehicle.vehicle_type,
                    ParkingSlot.status == SlotStatus.AVAILABLE,
                    ParkingSlot.is_active.is_(True),
                )
                .order_by(ParkingSlot.floor.asc(), ParkingSlot.slot_number.asc(), ParkingSlot.id.asc())
                .limit(1)
            )
            if db.bind and db.bind.dialect.name == "postgresql":
                slot_stmt = slot_stmt.with_for_update(skip_locked=True)

            slot = db.scalar(slot_stmt)
            if slot is None:
                raise CapacityFullError(
                    f"No available parking slots for vehicle type '{vehicle.vehicle_type.value}'."
                )

        # Atomic conditional update to guard against concurrent allocation on any dialect.
        update_result = db.execute(
            update(ParkingSlot)
            .where(
                ParkingSlot.id == slot.id,
                ParkingSlot.status == SlotStatus.AVAILABLE,
                ParkingSlot.is_active.is_(True),
            )
            .values(status=SlotStatus.OCCUPIED, updated_at=utc_now())
        )
        if update_result.rowcount != 1:
            raise ConflictError(
                "Selected parking slot was concurrently allocated. Please retry.",
                error_code="CONCURRENT_SLOT_ALLOCATION",
            )

        session_obj = ParkingSession(
            vehicle_id=vehicle.id,
            slot_id=slot.id,
            entry_time=utc_now(),
            status=SessionStatus.ACTIVE,
            notes=payload.notes,
        )
        db.add(session_obj)
        db.flush()
        db.commit()
    except (BusinessValidationError, ConflictError, CapacityFullError, NotFoundError):
        db.rollback()
        raise
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            "Concurrent entry or slot allocation conflict detected.",
            error_code="CONCURRENT_ALLOCATION_CONFLICT",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise DatabaseOperationError(
            "Failed to register vehicle entry due to a database error."
        ) from exc

    return _load_session_with_relations(db, session_obj.id)


def register_exit(db: Session, payload: ParkingExitRequest) -> ParkingSession:
    """Register a vehicle exit, calculate duration/fee on the backend, and release the slot."""
    try:
        if payload.session_id is not None:
            session_obj = db.scalar(
                select(ParkingSession)
                .options(joinedload(ParkingSession.vehicle), joinedload(ParkingSession.slot))
                .where(ParkingSession.id == payload.session_id)
            )
            if session_obj is None:
                raise NotFoundError(f"Parking session {payload.session_id} not found.")
            if session_obj.status != SessionStatus.ACTIVE:
                raise BusinessValidationError(
                    f"Parking session {payload.session_id} is already '{session_obj.status.value}'."
                )
        else:
            vehicle = db.scalar(
                select(Vehicle).where(
                    Vehicle.registration_number == payload.registration_number
                )
            )
            if vehicle is None:
                raise NotFoundError(
                    f"Vehicle '{payload.registration_number}' not found."
                )
            session_obj = db.scalar(
                select(ParkingSession)
                .options(joinedload(ParkingSession.vehicle), joinedload(ParkingSession.slot))
                .where(
                    ParkingSession.vehicle_id == vehicle.id,
                    ParkingSession.status == SessionStatus.ACTIVE,
                )
            )
            if session_obj is None:
                raise NotFoundError(
                    f"No active parking session found for vehicle '{payload.registration_number}'."
                )

        exit_time = utc_now()
        entry_time = _ensure_utc(session_obj.entry_time)
        elapsed_seconds = max(0.0, (exit_time - entry_time).total_seconds())
        duration_minutes = math.ceil(elapsed_seconds / 60) if elapsed_seconds > 0 else 0

        rate = get_active_rate_for_vehicle_type(db, session_obj.vehicle.vehicle_type)
        calculated_fee = calculate_parking_fee(duration_minutes, rate)

        session_obj.exit_time = exit_time
        session_obj.duration_minutes = duration_minutes
        session_obj.calculated_fee = calculated_fee
        session_obj.status = SessionStatus.COMPLETED
        if payload.notes:
            session_obj.notes = (
                f"{session_obj.notes} | Exit: {payload.notes}"
                if session_obj.notes
                else payload.notes
            )

        # Create a pending payment record linked to this session.
        pending_payment = Payment(
            session_id=session_obj.id,
            amount=calculated_fee,
            payment_method=PaymentMethod.CASH,
            status=PaymentStatus.PENDING,
        )
        db.add(pending_payment)

        # Release the slot within the same transaction; only visible after commit succeeds.
        session_obj.slot.status = SlotStatus.AVAILABLE
        session_obj.slot.updated_at = exit_time

        db.commit()
    except (NotFoundError, BusinessValidationError):
        db.rollback()
        raise
    except SQLAlchemyError as exc:
        db.rollback()
        raise DatabaseOperationError(
            "Failed to register vehicle exit due to a database error."
        ) from exc

    return _load_session_with_relations(db, session_obj.id)


def list_sessions(
    db: Session,
    registration_number: str | None = None,
    status: SessionStatus | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[ParkingSession]:
    """List parking sessions (active or completed history), optionally filtered by vehicle."""
    stmt = (
        select(ParkingSession)
        .join(ParkingSession.vehicle)
        .options(
            joinedload(ParkingSession.vehicle),
            joinedload(ParkingSession.slot),
            joinedload(ParkingSession.payments),
        )
    )
    if registration_number:
        cleaned = registration_number.strip().upper().replace(" ", "").replace("-", "")
        stmt = stmt.where(Vehicle.registration_number.contains(cleaned))
    if status is not None:
        stmt = stmt.where(ParkingSession.status == status)

    stmt = stmt.order_by(ParkingSession.entry_time.desc()).offset(offset).limit(limit)
    return list(db.scalars(stmt).unique().all())


def get_session(db: Session, session_id: int) -> ParkingSession:
    """Fetch a single parking session by ID."""
    return _load_session_with_relations(db, session_id)


def preview_exit(db: Session, session_id: int) -> dict:
    """Compute a read-only exit duration and fee preview using backend pricing rules."""
    session_obj = _load_session_with_relations(db, session_id)
    if session_obj.status != SessionStatus.ACTIVE:
        raise BusinessValidationError(
            f"Parking session {session_id} is already '{session_obj.status.value}'."
        )

    preview_time = utc_now()
    entry_time = _ensure_utc(session_obj.entry_time)
    elapsed_seconds = max(0.0, (preview_time - entry_time).total_seconds())
    duration_minutes = math.ceil(elapsed_seconds / 60) if elapsed_seconds > 0 else 0
    rate = get_active_rate_for_vehicle_type(db, session_obj.vehicle.vehicle_type)
    estimated_fee = calculate_parking_fee(duration_minutes, rate)

    return {
        "session_id": session_obj.id,
        "registration_number": session_obj.vehicle.registration_number,
        "vehicle_type": session_obj.vehicle.vehicle_type,
        "slot_id": session_obj.slot.id,
        "slot_number": session_obj.slot.slot_number,
        "floor": session_obj.slot.floor,
        "entry_time": session_obj.entry_time,
        "preview_time": preview_time,
        "duration_minutes": duration_minutes,
        "estimated_fee": estimated_fee,
    }
