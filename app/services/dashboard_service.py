"""Business logic for real-time dashboard statistics via SQL queries."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.enums import PaymentStatus, SessionStatus, SlotStatus, VehicleType
from app.models.parking_session import ParkingSession
from app.models.parking_slot import ParkingSlot
from app.models.payment import Payment
from app.schemas.dashboard import DashboardStatsResponse, VehicleTypeSlotStats


def get_dashboard_stats(db: Session) -> DashboardStatsResponse:
    """Compute parking dashboard statistics directly from database queries."""
    now_utc = datetime.now(timezone.utc)
    today_start = now_utc.replace(hour=0, minute=0, second=0, microsecond=0)

    # Slot counts by status and vehicle type
    slot_rows = db.execute(
        select(
            ParkingSlot.vehicle_type,
            ParkingSlot.status,
            func.count(ParkingSlot.id),
        )
        .where(ParkingSlot.is_active.is_(True))
        .group_by(ParkingSlot.vehicle_type, ParkingSlot.status)
    ).all()

    by_type: dict[VehicleType, dict[SlotStatus, int]] = {
        vt: {SlotStatus.AVAILABLE: 0, SlotStatus.OCCUPIED: 0, SlotStatus.MAINTENANCE: 0}
        for vt in VehicleType
    }
    for vt, st, count in slot_rows:
        by_type[vt][st] = int(count)

    slots_by_vehicle_type: list[VehicleTypeSlotStats] = []
    total_slots = 0
    available_slots = 0
    occupied_slots = 0
    maintenance_slots = 0

    for vt in VehicleType:
        avail = by_type[vt][SlotStatus.AVAILABLE]
        occ = by_type[vt][SlotStatus.OCCUPIED]
        maint = by_type[vt][SlotStatus.MAINTENANCE]
        vt_total = avail + occ + maint
        total_slots += vt_total
        available_slots += avail
        occupied_slots += occ
        maintenance_slots += maint
        slots_by_vehicle_type.append(
            VehicleTypeSlotStats(
                vehicle_type=vt,
                total=vt_total,
                available=avail,
                occupied=occ,
                maintenance=maint,
            )
        )

    occupancy_rate = (
        round((occupied_slots / total_slots) * 100.0, 2) if total_slots > 0 else 0.0
    )

    active_sessions = int(
        db.scalar(
            select(func.count(ParkingSession.id)).where(
                ParkingSession.status == SessionStatus.ACTIVE
            )
        )
        or 0
    )

    total_completed_sessions = int(
        db.scalar(
            select(func.count(ParkingSession.id)).where(
                ParkingSession.status == SessionStatus.COMPLETED
            )
        )
        or 0
    )

    completed_sessions_today = int(
        db.scalar(
            select(func.count(ParkingSession.id)).where(
                ParkingSession.status == SessionStatus.COMPLETED,
                ParkingSession.exit_time >= today_start,
            )
        )
        or 0
    )

    total_revenue = Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Payment.amount), 0)).where(
                Payment.status == PaymentStatus.PAID
            )
        )
        or 0
    ).quantize(Decimal("0.01"))

    revenue_today = Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Payment.amount), 0)).where(
                Payment.status == PaymentStatus.PAID,
                Payment.paid_at >= today_start,
            )
        )
        or 0
    ).quantize(Decimal("0.01"))

    pending_row = db.execute(
        select(
            func.count(Payment.id),
            func.coalesce(func.sum(Payment.amount), 0),
        ).where(Payment.status == PaymentStatus.PENDING)
    ).one()
    pending_payments_count = int(pending_row[0] or 0)
    pending_payments_amount = Decimal(pending_row[1] or 0).quantize(Decimal("0.01"))

    return DashboardStatsResponse(
        total_slots=total_slots,
        available_slots=available_slots,
        occupied_slots=occupied_slots,
        maintenance_slots=maintenance_slots,
        occupancy_rate_percent=occupancy_rate,
        active_sessions=active_sessions,
        completed_sessions_today=completed_sessions_today,
        total_completed_sessions=total_completed_sessions,
        total_revenue=total_revenue,
        revenue_today=revenue_today,
        pending_payments_count=pending_payments_count,
        pending_payments_amount=pending_payments_amount,
        slots_by_vehicle_type=slots_by_vehicle_type,
    )
