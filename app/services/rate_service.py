"""Business logic for parking rates and backend fee calculation."""

import math
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BusinessValidationError
from app.models.enums import VehicleType
from app.models.parking_rate import ParkingRate
from app.schemas.rate import ParkingRateUpsert


def upsert_rate(db: Session, payload: ParkingRateUpsert) -> ParkingRate:
    """Create or update the parking rate configuration for a vehicle type."""
    rate = db.scalar(
        select(ParkingRate).where(ParkingRate.vehicle_type == payload.vehicle_type)
    )
    if rate is None:
        rate = ParkingRate(
            vehicle_type=payload.vehicle_type,
            base_rate=payload.base_rate,
            base_hours=payload.base_hours,
            hourly_rate=payload.hourly_rate,
            daily_max_rate=payload.daily_max_rate,
            is_active=payload.is_active,
        )
        db.add(rate)
    else:
        rate.base_rate = payload.base_rate
        rate.base_hours = payload.base_hours
        rate.hourly_rate = payload.hourly_rate
        rate.daily_max_rate = payload.daily_max_rate
        rate.is_active = payload.is_active

    db.commit()
    db.refresh(rate)
    return rate


def list_rates(db: Session, active_only: bool = False) -> list[ParkingRate]:
    """List configured parking rates."""
    stmt = select(ParkingRate)
    if active_only:
        stmt = stmt.where(ParkingRate.is_active.is_(True))
    stmt = stmt.order_by(ParkingRate.vehicle_type.asc())
    return list(db.scalars(stmt).all())


def get_active_rate_for_vehicle_type(
    db: Session, vehicle_type: VehicleType
) -> ParkingRate:
    """Fetch the active parking rate for a given vehicle type."""
    rate = db.scalar(
        select(ParkingRate).where(
            ParkingRate.vehicle_type == vehicle_type,
            ParkingRate.is_active.is_(True),
        )
    )
    if rate is None:
        raise BusinessValidationError(
            f"No active parking rate configured for vehicle type '{vehicle_type.value}'."
        )
    return rate


def calculate_parking_fee(duration_minutes: int, rate: ParkingRate) -> Decimal:
    """Calculate parking fee deterministically from duration and configured rate.

    Minimum billable duration is 1 hour (covered by base_rate for up to base_hours).
    Additional hours beyond base_hours are charged at hourly_rate.
    If daily_max_rate is set, total fee is capped per 24-hour day.
    """
    if duration_minutes < 0:
        raise BusinessValidationError("Parking duration cannot be negative.")

    total_hours = max(1, math.ceil(duration_minutes / 60))

    if total_hours <= rate.base_hours:
        fee = Decimal(rate.base_rate)
    else:
        extra_hours = total_hours - rate.base_hours
        fee = Decimal(rate.base_rate) + (Decimal(extra_hours) * Decimal(rate.hourly_rate))

    if rate.daily_max_rate is not None:
        days = max(1, math.ceil(total_hours / 24))
        max_cap = Decimal(days) * Decimal(rate.daily_max_rate)
        fee = min(fee, max_cap)

    return fee.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
