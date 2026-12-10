"""Business logic for vehicle registration and lookup."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models.enums import VehicleType
from app.models.vehicle import Vehicle
from app.schemas.common import normalize_registration_number
from app.schemas.vehicle import VehicleCreate


def register_vehicle(db: Session, payload: VehicleCreate) -> Vehicle:
    """Register a new vehicle with normalized registration number."""
    existing = db.scalar(
        select(Vehicle).where(
            Vehicle.registration_number == payload.registration_number
        )
    )
    if existing:
        raise ConflictError(
            f"Vehicle '{payload.registration_number}' is already registered.",
            error_code="DUPLICATE_VEHICLE",
        )

    vehicle = Vehicle(
        registration_number=payload.registration_number,
        vehicle_type=payload.vehicle_type,
        owner_name=payload.owner_name,
        owner_phone=payload.owner_phone,
    )
    db.add(vehicle)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            f"Vehicle '{payload.registration_number}' is already registered.",
            error_code="DUPLICATE_VEHICLE",
        ) from exc
    db.refresh(vehicle)
    return vehicle


def list_vehicles(
    db: Session,
    registration_number: str | None = None,
    vehicle_type: VehicleType | None = None,
) -> list[Vehicle]:
    """List registered vehicles with optional search and type filter."""
    stmt = select(Vehicle)
    if registration_number:
        cleaned = registration_number.strip().upper().replace(" ", "").replace("-", "")
        stmt = stmt.where(Vehicle.registration_number.contains(cleaned))
    if vehicle_type is not None:
        stmt = stmt.where(Vehicle.vehicle_type == vehicle_type)

    stmt = stmt.order_by(Vehicle.created_at.desc())
    return list(db.scalars(stmt).all())


def get_vehicle_by_registration(db: Session, registration_number: str) -> Vehicle:
    """Fetch a vehicle by its normalized registration number."""
    normalized = normalize_registration_number(registration_number)
    vehicle = db.scalar(
        select(Vehicle).where(Vehicle.registration_number == normalized)
    )
    if not vehicle:
        raise NotFoundError(f"Vehicle '{normalized}' not found.")
    return vehicle
