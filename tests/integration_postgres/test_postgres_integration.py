"""PostgreSQL integration tests covering migrations, enums, indexes, locking, and rollbacks."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.exceptions import (
    CapacityFullError,
    ConflictError,
    DatabaseOperationError,
)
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
from app.schemas.parking import ParkingEntryRequest, ParkingExitRequest
from app.services import parking_service

pytestmark = pytest.mark.postgres


def test_pg_alembic_schema_tables_and_enums(pg_session: Session):
    """Verify Alembic created all expected tables and native PostgreSQL enum types."""
    tables = set(
        pg_session.scalars(
            text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'public'"
            )
        ).all()
    )
    assert {
        "alembic_version",
        "parking_slots",
        "vehicles",
        "parking_rates",
        "parking_sessions",
        "payments",
    }.issubset(tables)

    enums = set(
        pg_session.scalars(
            text(
                "SELECT t.typname FROM pg_type t "
                "JOIN pg_namespace n ON n.oid = t.typnamespace "
                "WHERE t.typtype = 'e' AND n.nspname = 'public'"
            )
        ).all()
    )
    assert {
        "vehicle_type_enum",
        "slot_status_enum",
        "session_status_enum",
        "payment_method_enum",
        "payment_status_enum",
    }.issubset(enums)


def test_pg_entry_automatic_allocation_exit_and_slot_release(
    pg_client: TestClient, pg_session: Session, pg_seeded_rates
):
    """Verify full parking lifecycle against PostgreSQL."""
    slot = pg_client.post(
        "/api/v1/slots",
        json={"slot_number": "PG-101", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    )
    assert slot.status_code == 201
    slot_id = slot.json()["id"]

    entry = pg_client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "mh-12 pg 1001", "vehicle_type": "FOUR_WHEELER"},
    )
    assert entry.status_code == 201
    session_id = entry.json()["id"]
    assert entry.json()["slot"]["id"] == slot_id
    assert entry.json()["vehicle"]["registration_number"] == "MH12PG1001"

    # Backdate entry_time by 125 minutes (3 billable hours -> 30 + 2*20 = 70.00)
    session_row = pg_session.get(ParkingSession, session_id)
    session_row.entry_time = utc_now() - timedelta(minutes=125)
    pg_session.commit()

    exit_resp = pg_client.post(
        "/api/v1/parking/exit",
        json={"registration_number": "MH12PG1001"},
    )
    assert exit_resp.status_code == 200
    exit_data = exit_resp.json()
    assert exit_data["status"] == "COMPLETED"
    assert exit_data["calculated_fee"] == "70.00"
    assert exit_data["payments"][0]["status"] == "PENDING"

    pg_session.expire_all()
    assert pg_session.get(ParkingSlot, slot_id).status == SlotStatus.AVAILABLE


def test_pg_duplicate_active_vehicle_and_capacity_full(
    pg_client: TestClient, pg_seeded_rates
):
    """Verify duplicate active vehicle rejection and capacity full handling on PostgreSQL."""
    pg_client.post(
        "/api/v1/slots",
        json={"slot_number": "PG-201", "floor": "2", "vehicle_type": "TWO_WHEELER"},
    )

    first = pg_client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "KA01PG0001", "vehicle_type": "TWO_WHEELER"},
    )
    assert first.status_code == 201

    dup = pg_client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "ka-01-pg-0001", "vehicle_type": "TWO_WHEELER"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "DUPLICATE_ACTIVE_SESSION"

    full = pg_client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "KA01PG0002", "vehicle_type": "TWO_WHEELER"},
    )
    assert full.status_code == 409
    assert full.json()["error"]["code"] == "CAPACITY_FULL"


def test_pg_partial_unique_indexes_and_constraints(pg_session: Session):
    """Verify PostgreSQL partial unique indexes and check constraints directly."""
    slot1 = ParkingSlot(
        slot_number="PG-301", floor="3", vehicle_type=VehicleType.FOUR_WHEELER
    )
    slot2 = ParkingSlot(
        slot_number="PG-302", floor="3", vehicle_type=VehicleType.FOUR_WHEELER
    )
    v1 = Vehicle(registration_number="PGIDX0001", vehicle_type=VehicleType.FOUR_WHEELER)
    v2 = Vehicle(registration_number="PGIDX0002", vehicle_type=VehicleType.FOUR_WHEELER)
    pg_session.add_all([slot1, slot2, v1, v2])
    pg_session.commit()

    # Active session for v1 on slot1
    s1 = ParkingSession(
        vehicle_id=v1.id, slot_id=slot1.id, status=SessionStatus.ACTIVE
    )
    pg_session.add(s1)
    pg_session.commit()

    # Second ACTIVE session for same vehicle must violate uq_active_vehicle_session
    pg_session.add(
        ParkingSession(vehicle_id=v1.id, slot_id=slot2.id, status=SessionStatus.ACTIVE)
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # Second ACTIVE session for same slot must violate uq_active_slot_session
    pg_session.add(
        ParkingSession(vehicle_id=v2.id, slot_id=slot1.id, status=SessionStatus.ACTIVE)
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # Complete s1 and verify uq_paid_session_payment allows only one PAID payment
    s1.status = SessionStatus.COMPLETED
    s1.calculated_fee = Decimal("30.00")
    pg_session.commit()

    pg_session.add(
        Payment(
            session_id=s1.id,
            amount=Decimal("30.00"),
            payment_method=PaymentMethod.UPI,
            status=PaymentStatus.PAID,
            transaction_reference="PG-TXN-1",
            paid_at=utc_now(),
        )
    )
    pg_session.commit()

    pg_session.add(
        Payment(
            session_id=s1.id,
            amount=Decimal("30.00"),
            payment_method=PaymentMethod.CASH,
            status=PaymentStatus.PAID,
            transaction_reference="PG-TXN-2",
            paid_at=utc_now(),
        )
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()

    # CheckConstraint on negative rate
    pg_session.add(
        ParkingRate(
            vehicle_type=VehicleType.HEAVY,
            base_rate=Decimal("-5.00"),
            base_hours=1,
            hourly_rate=Decimal("10.00"),
        )
    )
    with pytest.raises(IntegrityError):
        pg_session.commit()
    pg_session.rollback()


def test_pg_concurrent_slot_allocation_skip_locked(
    pg_client: TestClient, pg_session_factory, pg_seeded_rates
):
    """Verify PostgreSQL FOR UPDATE SKIP LOCKED allocates distinct slots concurrently."""
    for num in ("PG-C01", "PG-C02", "PG-C03"):
        resp = pg_client.post(
            "/api/v1/slots",
            json={"slot_number": num, "floor": "1", "vehicle_type": "FOUR_WHEELER"},
        )
        assert resp.status_code == 201

    def _enter(reg: str) -> tuple[str, int | None]:
        session = pg_session_factory()
        try:
            created = parking_service.register_entry(
                session,
                ParkingEntryRequest(
                    registration_number=reg,
                    vehicle_type=VehicleType.FOUR_WHEELER,
                ),
            )
            return ("SUCCESS", created.slot_id)
        except (CapacityFullError, ConflictError) as exc:
            return (f"REJECTED:{exc.error_code}", None)
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [
            pool.submit(_enter, reg)
            for reg in ("PGCONC01", "PGCONC02", "PGCONC03", "PGCONC04")
        ]
        results = [f.result() for f in futures]

    successes = [r for r in results if r[0] == "SUCCESS"]
    rejections = [r for r in results if r[0].startswith("REJECTED:")]
    assert len(successes) == 3
    assert len(rejections) == 1
    assert len({slot_id for _, slot_id in successes}) == 3


def test_pg_transaction_rollback_on_entry_and_exit_failure(
    pg_client: TestClient, pg_session: Session, pg_seeded_rates, monkeypatch
):
    """Verify PostgreSQL transaction rollback leaves no inconsistent slot or session state."""
    slot = pg_client.post(
        "/api/v1/slots",
        json={"slot_number": "PG-R01", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    def _fail_commit():
        raise OperationalError("COMMIT", {}, Exception("Simulated PG commit failure"))

    monkeypatch.setattr(pg_session, "commit", _fail_commit)
    with pytest.raises(DatabaseOperationError):
        parking_service.register_entry(
            pg_session,
            ParkingEntryRequest(
                registration_number="PGRB0001",
                vehicle_type=VehicleType.FOUR_WHEELER,
            ),
        )
    monkeypatch.undo()

    pg_session.expire_all()
    assert pg_session.get(ParkingSlot, slot["id"]).status == SlotStatus.AVAILABLE
    assert (
        pg_session.scalars(
            select(ParkingSession).where(ParkingSession.status == SessionStatus.ACTIVE)
        ).all()
        == []
    )

    # Now perform valid entry, then fail exit commit
    entry = pg_client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "PGRB0002", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    monkeypatch.setattr(pg_session, "commit", _fail_commit)
    with pytest.raises(DatabaseOperationError):
        parking_service.register_exit(
            pg_session,
            ParkingExitRequest(session_id=entry["id"]),
        )
    monkeypatch.undo()

    pg_session.expire_all()
    assert pg_session.get(ParkingSlot, slot["id"]).status == SlotStatus.OCCUPIED
    assert pg_session.get(ParkingSession, entry["id"]).status == SessionStatus.ACTIVE
    assert pg_session.scalars(select(Payment)).all() == []
