"""Business logic for managing parking slots."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import BusinessValidationError, ConflictError, NotFoundError
from app.models.enums import SessionStatus, SlotStatus, VehicleType
from app.models.parking_session import ParkingSession
from app.models.parking_slot import ParkingSlot
from app.schemas.slot import ParkingSlotCreate, ParkingSlotUpdate


def create_slot(db: Session, payload: ParkingSlotCreate) -> ParkingSlot:
    """Create a new parking slot."""
    existing = db.scalar(
        select(ParkingSlot).where(ParkingSlot.slot_number == payload.slot_number)
    )
    if existing:
        raise ConflictError(
            f"Parking slot '{payload.slot_number}' already exists.",
            error_code="DUPLICATE_SLOT",
        )

    slot = ParkingSlot(
        slot_number=payload.slot_number,
        floor=payload.floor,
        vehicle_type=payload.vehicle_type,
        status=SlotStatus.AVAILABLE,
        is_active=payload.is_active,
    )
    db.add(slot)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            f"Parking slot '{payload.slot_number}' already exists.",
            error_code="DUPLICATE_SLOT",
        ) from exc
    db.refresh(slot)
    return slot


def list_slots(
    db: Session,
    status: SlotStatus | None = None,
    vehicle_type: VehicleType | None = None,
    floor: str | None = None,
    is_active: bool | None = None,
) -> list[ParkingSlot]:
    """List parking slots with optional filters."""
    stmt = select(ParkingSlot)
    if status is not None:
        stmt = stmt.where(ParkingSlot.status == status)
    if vehicle_type is not None:
        stmt = stmt.where(ParkingSlot.vehicle_type == vehicle_type)
    if floor is not None:
        stmt = stmt.where(ParkingSlot.floor == floor.strip())
    if is_active is not None:
        stmt = stmt.where(ParkingSlot.is_active == is_active)

    stmt = stmt.order_by(ParkingSlot.floor.asc(), ParkingSlot.slot_number.asc())
    return list(db.scalars(stmt).all())


def get_slot(db: Session, slot_id: int) -> ParkingSlot:
    """Fetch a single parking slot by ID."""
    slot = db.get(ParkingSlot, slot_id)
    if not slot:
        raise NotFoundError(f"Parking slot with id {slot_id} not found.")
    return slot


def update_slot(db: Session, slot_id: int, payload: ParkingSlotUpdate) -> ParkingSlot:
    """Update a parking slot's attributes while protecting active sessions."""
    slot = get_slot(db, slot_id)

    active_session = db.scalar(
        select(ParkingSession).where(
            ParkingSession.slot_id == slot.id,
            ParkingSession.status == SessionStatus.ACTIVE,
        )
    )
    if active_session and (
        (payload.status is not None and payload.status != SlotStatus.OCCUPIED)
        or (payload.is_active is False)
        or (payload.vehicle_type is not None and payload.vehicle_type != slot.vehicle_type)
    ):
        raise BusinessValidationError(
            "Cannot modify status, active state, or vehicle type of a slot with an active session."
        )

    if payload.floor is not None:
        slot.floor = payload.floor.strip()
    if payload.vehicle_type is not None:
        slot.vehicle_type = payload.vehicle_type
    if payload.status is not None:
        slot.status = payload.status
    if payload.is_active is not None:
        slot.is_active = payload.is_active

    db.commit()
    db.refresh(slot)
    return slot
