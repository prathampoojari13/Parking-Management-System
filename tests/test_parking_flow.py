"""Tests for core parking entry, exit, slot allocation, release, and history."""

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.models.parking_session import ParkingSession


def _create_slot(
    client: TestClient,
    slot_number: str,
    vehicle_type: str = "FOUR_WHEELER",
    floor: str = "1",
) -> dict:
    resp = client.post(
        "/api/v1/slots",
        json={
            "slot_number": slot_number,
            "floor": floor,
            "vehicle_type": vehicle_type,
        },
    )
    assert resp.status_code == 201
    return resp.json()


def test_successful_vehicle_entry_and_automatic_slot_allocation(
    client: TestClient, seeded_rates
):
    slot1 = _create_slot(client, "A-101", "FOUR_WHEELER", "1")
    slot2 = _create_slot(client, "A-102", "FOUR_WHEELER", "1")

    entry_resp = client.post(
        "/api/v1/parking/entry",
        json={
            "registration_number": "mh-12 ab 1234",
            "vehicle_type": "FOUR_WHEELER",
            "owner_name": "Aarav Sharma",
        },
    )
    assert entry_resp.status_code == 201
    data = entry_resp.json()
    assert data["status"] == "ACTIVE"
    assert data["vehicle"]["registration_number"] == "MH12AB1234"
    assert data["slot"]["id"] == slot1["id"]
    assert data["slot"]["slot_number"] == "A-101"

    # Available slots should now only contain A-102
    avail_resp = client.get("/api/v1/slots/available")
    assert avail_resp.status_code == 200
    assert [s["id"] for s in avail_resp.json()] == [slot2["id"]]

    # Occupied slots should contain A-101
    occ_resp = client.get("/api/v1/slots/occupied")
    assert occ_resp.status_code == 200
    assert [s["id"] for s in occ_resp.json()] == [slot1["id"]]


def test_duplicate_active_vehicle_entry_rejected(client: TestClient, seeded_rates):
    _create_slot(client, "A-101", "FOUR_WHEELER")
    _create_slot(client, "A-102", "FOUR_WHEELER")

    first = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "KA01HH1111", "vehicle_type": "FOUR_WHEELER"},
    )
    assert first.status_code == 201

    second = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "ka-01-hh-1111", "vehicle_type": "FOUR_WHEELER"},
    )
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "DUPLICATE_ACTIVE_SESSION"


def test_no_available_slots_returns_capacity_full(client: TestClient, seeded_rates):
    _create_slot(client, "B-201", "TWO_WHEELER")

    first = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "MH01XY0001", "vehicle_type": "TWO_WHEELER"},
    )
    assert first.status_code == 201

    second = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "MH01XY0002", "vehicle_type": "TWO_WHEELER"},
    )
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "CAPACITY_FULL"


def test_successful_vehicle_exit_releases_slot_and_records_history(
    client: TestClient, db_session: Session, seeded_rates
):
    slot = _create_slot(client, "C-301", "FOUR_WHEELER")

    entry = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "DL01CA9999", "vehicle_type": "FOUR_WHEELER"},
    )
    assert entry.status_code == 201
    session_id = entry.json()["id"]

    # Backdate entry_time by 2 hours 15 minutes (135 minutes -> 3 billable hours)
    session_row = db_session.get(ParkingSession, session_id)
    session_row.entry_time = utc_now() - timedelta(minutes=135)
    db_session.commit()

    exit_resp = client.post(
        "/api/v1/parking/exit",
        json={"registration_number": "dl 01 ca 9999"},
    )
    assert exit_resp.status_code == 200
    exit_data = exit_resp.json()
    assert exit_data["status"] == "COMPLETED"
    assert exit_data["exit_time"] is not None
    assert exit_data["duration_minutes"] >= 135
    # 3 hours: base_rate(30) + 2 * hourly_rate(20) = 70.00
    assert exit_data["calculated_fee"] == "70.00"
    assert len(exit_data["payments"]) == 1
    assert exit_data["payments"][0]["status"] == "PENDING"

    # Slot must now be AVAILABLE again
    avail = client.get("/api/v1/slots/available").json()
    assert [s["id"] for s in avail] == [slot["id"]]

    # Another vehicle can now be allocated the released slot
    reentry = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "DL01CA8888", "vehicle_type": "FOUR_WHEELER"},
    )
    assert reentry.status_code == 201
    assert reentry.json()["slot"]["id"] == slot["id"]

    # Parking history search by registration number
    history = client.get(
        "/api/v1/parking/sessions",
        params={"registration_number": "DL01CA9999", "status": "COMPLETED"},
    )
    assert history.status_code == 200
    items = history.json()
    assert len(items) == 1
    assert items[0]["id"] == session_id
    assert items[0]["calculated_fee"] == "70.00"


def test_invalid_vehicle_exit_cases(client: TestClient, seeded_rates):
    # Unknown vehicle
    resp1 = client.post(
        "/api/v1/parking/exit", json={"registration_number": "UNKNOWN123"}
    )
    assert resp1.status_code == 404

    # Unknown session id
    resp2 = client.post("/api/v1/parking/exit", json={"session_id": 99999})
    assert resp2.status_code == 404

    # Already completed session
    _create_slot(client, "D-101", "EV")
    entry = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "EV01AA0001", "vehicle_type": "EV"},
    ).json()
    exit_ok = client.post("/api/v1/parking/exit", json={"session_id": entry["id"]})
    assert exit_ok.status_code == 200

    exit_again = client.post("/api/v1/parking/exit", json={"session_id": entry["id"]})
    assert exit_again.status_code == 400
    assert exit_again.json()["error"]["code"] == "VALIDATION_ERROR"
