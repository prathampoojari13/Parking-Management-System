"""Tests for database transaction failures and concurrent slot allocation."""

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.exceptions import (
    CapacityFullError,
    ConflictError,
    DatabaseOperationError,
)
from app.models.enums import SessionStatus, SlotStatus, VehicleType
from app.models.parking_session import ParkingSession
from app.models.parking_slot import ParkingSlot
from app.schemas.parking import ParkingEntryRequest, ParkingExitRequest
from app.services import parking_service


def test_entry_rolls_back_on_commit_failure(
    client: TestClient, db_session: Session, seeded_rates, monkeypatch
):
    slot = client.post(
        "/api/v1/slots",
        json={"slot_number": "F-101", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    def _fail_commit():
        raise OperationalError("COMMIT", {}, Exception("Simulated DB failure"))

    monkeypatch.setattr(db_session, "commit", _fail_commit)

    try:
        parking_service.register_entry(
            db_session,
            ParkingEntryRequest(
                registration_number="MH14ZZ0001",
                vehicle_type=VehicleType.FOUR_WHEELER,
            ),
        )
        assert False, "Expected DatabaseOperationError"
    except DatabaseOperationError:
        pass

    # Verify rollback left slot AVAILABLE and no active session exists
    monkeypatch.undo()
    db_session.expire_all()
    slot_row = db_session.get(ParkingSlot, slot["id"])
    assert slot_row.status == SlotStatus.AVAILABLE
    active = db_session.scalars(
        select(ParkingSession).where(ParkingSession.status == SessionStatus.ACTIVE)
    ).all()
    assert len(active) == 0


def test_exit_rolls_back_and_keeps_slot_occupied_on_commit_failure(
    client: TestClient, db_session: Session, seeded_rates, monkeypatch
):
    slot = client.post(
        "/api/v1/slots",
        json={"slot_number": "F-102", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    entry = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "MH14ZZ0002", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    def _fail_commit():
        raise OperationalError("COMMIT", {}, Exception("Simulated DB failure on exit"))

    monkeypatch.setattr(db_session, "commit", _fail_commit)

    try:
        parking_service.register_exit(
            db_session,
            ParkingExitRequest(session_id=entry["id"]),
        )
        assert False, "Expected DatabaseOperationError"
    except DatabaseOperationError:
        pass

    monkeypatch.undo()
    db_session.expire_all()
    slot_row = db_session.get(ParkingSlot, slot["id"])
    session_row = db_session.get(ParkingSession, entry["id"])
    # Slot MUST NOT become available if exit failed to commit
    assert slot_row.status == SlotStatus.OCCUPIED
    assert session_row.status == SessionStatus.ACTIVE


def test_concurrent_slot_allocation_allows_only_one_winner(
    client: TestClient, db_session_factory, seeded_rates
):
    slot = client.post(
        "/api/v1/slots",
        json={"slot_number": "G-101", "floor": "G", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    def _attempt_entry(reg: str) -> str:
        session = db_session_factory()
        try:
            parking_service.register_entry(
                session,
                ParkingEntryRequest(
                    registration_number=reg,
                    vehicle_type=VehicleType.FOUR_WHEELER,
                ),
            )
            return "SUCCESS"
        except (CapacityFullError, ConflictError) as exc:
            return f"REJECTED:{exc.error_code}"
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(_attempt_entry, "CONC0001")
        f2 = pool.submit(_attempt_entry, "CONC0002")
        results = [f1.result(), f2.result()]

    assert results.count("SUCCESS") == 1
    assert sum(1 for r in results if r.startswith("REJECTED:")) == 1

    verify_db = db_session_factory()
    try:
        active_sessions = verify_db.scalars(
            select(ParkingSession).where(
                ParkingSession.slot_id == slot["id"],
                ParkingSession.status == SessionStatus.ACTIVE,
            )
        ).all()
        assert len(active_sessions) == 1
    finally:
        verify_db.close()
