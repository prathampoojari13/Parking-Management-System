r"""Idempotent seed script for populating realistic demo data in the database.

Usage:
    .\.venv\Scripts\python.exe -m scripts.seed_demo_data
"""

from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select

from app.core.database import SessionLocal, utc_now
from app.models.enums import (
    PaymentMethod,
    PaymentStatus,
    SessionStatus,
    SlotStatus,
    VehicleType,
)
from app.models.parking_rate import ParkingRate
from app.models.parking_session import ParkingSession
from app.models.parking_slot import ParkingSlot
from app.models.payment import Payment
from app.models.vehicle import Vehicle


def seed_demo_data() -> None:
    """Insert initial rates, slots, vehicles, and sample sessions if not already present."""
    db = SessionLocal()
    try:
        # 1. Seed Parking Rates (idempotent by vehicle_type)
        default_rates = [
            {
                "vehicle_type": VehicleType.TWO_WHEELER,
                "base_rate": Decimal("10.00"),
                "base_hours": 1,
                "hourly_rate": Decimal("5.00"),
                "daily_max_rate": Decimal("60.00"),
            },
            {
                "vehicle_type": VehicleType.FOUR_WHEELER,
                "base_rate": Decimal("30.00"),
                "base_hours": 2,
                "hourly_rate": Decimal("20.00"),
                "daily_max_rate": Decimal("200.00"),
            },
            {
                "vehicle_type": VehicleType.EV,
                "base_rate": Decimal("25.00"),
                "base_hours": 1,
                "hourly_rate": Decimal("15.00"),
                "daily_max_rate": Decimal("150.00"),
            },
            {
                "vehicle_type": VehicleType.HEAVY,
                "base_rate": Decimal("50.00"),
                "base_hours": 1,
                "hourly_rate": Decimal("30.00"),
                "daily_max_rate": Decimal("300.00"),
            },
        ]
        for rate_data in default_rates:
            exists = db.scalar(
                select(ParkingRate).where(
                    ParkingRate.vehicle_type == rate_data["vehicle_type"]
                )
            )
            if not exists:
                db.add(ParkingRate(**rate_data, is_active=True))

        # 2. Seed Parking Slots (idempotent by slot_number)
        default_slots = [
            ("A-01", "1", VehicleType.FOUR_WHEELER),
            ("A-02", "1", VehicleType.FOUR_WHEELER),
            ("A-03", "1", VehicleType.FOUR_WHEELER),
            ("A-04", "1", VehicleType.FOUR_WHEELER),
            ("A-05", "1", VehicleType.FOUR_WHEELER),
            ("A-06", "1", VehicleType.FOUR_WHEELER),
            ("A-07", "1", VehicleType.FOUR_WHEELER),
            ("A-08", "1", VehicleType.FOUR_WHEELER),
            ("A-09", "1", VehicleType.FOUR_WHEELER),
            ("A-10", "1", VehicleType.FOUR_WHEELER),
            ("B-01", "G", VehicleType.TWO_WHEELER),
            ("EV-01", "1", VehicleType.EV),
        ]
        for slot_num, floor, vtype in default_slots:
            exists = db.scalar(
                select(ParkingSlot).where(ParkingSlot.slot_number == slot_num)
            )
            if not exists:
                db.add(
                    ParkingSlot(
                        slot_number=slot_num,
                        floor=floor,
                        vehicle_type=vtype,
                        status=SlotStatus.AVAILABLE,
                        is_active=True,
                    )
                )

        db.flush()

        # 3. Seed Sample Sessions & Payments only if no parking sessions exist yet
        has_sessions = db.scalar(select(ParkingSession.id).limit(1))
        if has_sessions is None:
            now = utc_now()
            sample_vehicles = [
                ("MH01API101", VehicleType.FOUR_WHEELER, "Rohan Mehta"),
                ("KA01AB1234", VehicleType.FOUR_WHEELER, "Ananya Nair"),
                ("MH12CD5678", VehicleType.FOUR_WHEELER, "Vikram Desai"),
                ("DL03EF9012", VehicleType.FOUR_WHEELER, "Priya Kapoor"),
            ]
            vehicles_by_reg: dict[str, Vehicle] = {}
            for reg, vtype, owner in sample_vehicles:
                veh = db.scalar(
                    select(Vehicle).where(Vehicle.registration_number == reg)
                )
                if not veh:
                    veh = Vehicle(
                        registration_number=reg,
                        vehicle_type=vtype,
                        owner_name=owner,
                    )
                    db.add(veh)
                    db.flush()
                vehicles_by_reg[reg] = veh

            slot_a01 = db.scalar(
                select(ParkingSlot).where(ParkingSlot.slot_number == "A-01")
            )
            slot_a04 = db.scalar(
                select(ParkingSlot).where(ParkingSlot.slot_number == "A-04")
            )
            slot_a05 = db.scalar(
                select(ParkingSlot).where(ParkingSlot.slot_number == "A-05")
            )
            slot_a08 = db.scalar(
                select(ParkingSlot).where(ParkingSlot.slot_number == "A-08")
            )

            if slot_a01 and slot_a04 and slot_a05 and slot_a08:
                # Completed & paid session from yesterday
                s_hist_1 = ParkingSession(
                    vehicle_id=vehicles_by_reg["MH12CD5678"].id,
                    slot_id=slot_a01.id,
                    entry_time=now - timedelta(days=1, hours=3),
                    exit_time=now - timedelta(days=1, hours=1, minutes=30),
                    status=SessionStatus.COMPLETED,
                    duration_minutes=90,
                    calculated_fee=Decimal("30.00"),
                )
                db.add(s_hist_1)
                db.flush()
                db.add(
                    Payment(
                        session_id=s_hist_1.id,
                        amount=Decimal("30.00"),
                        payment_method=PaymentMethod.UPI,
                        status=PaymentStatus.PAID,
                        transaction_reference="TXN-DEMO-001",
                        paid_at=now - timedelta(days=1, hours=1, minutes=28),
                    )
                )

                # Completed & paid session from earlier today
                s_hist_2 = ParkingSession(
                    vehicle_id=vehicles_by_reg["DL03EF9012"].id,
                    slot_id=slot_a08.id,
                    entry_time=now - timedelta(hours=4),
                    exit_time=now - timedelta(hours=1, minutes=15),
                    status=SessionStatus.COMPLETED,
                    duration_minutes=165,
                    calculated_fee=Decimal("50.00"),
                )
                db.add(s_hist_2)
                db.flush()
                db.add(
                    Payment(
                        session_id=s_hist_2.id,
                        amount=Decimal("50.00"),
                        payment_method=PaymentMethod.CARD,
                        status=PaymentStatus.PAID,
                        transaction_reference="TXN-DEMO-002",
                        paid_at=now - timedelta(hours=1, minutes=10),
                    )
                )

                # Two active sessions occupying A-04 and A-05
                for reg, slot in [("MH01API101", slot_a04), ("KA01AB1234", slot_a05)]:
                    slot.status = SlotStatus.OCCUPIED
                    db.add(
                        ParkingSession(
                            vehicle_id=vehicles_by_reg[reg].id,
                            slot_id=slot.id,
                            entry_time=now - timedelta(minutes=35),
                            status=SessionStatus.ACTIVE,
                        )
                    )

        db.commit()
        print("Demo seed completed successfully.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()
