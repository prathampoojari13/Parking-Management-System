"""Tests for parking charge calculation, payments, and dashboard stats."""

from datetime import timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.models.enums import VehicleType
from app.models.parking_rate import ParkingRate
from app.models.parking_session import ParkingSession
from app.services.rate_service import calculate_parking_fee


def test_parking_charge_calculation_tiers():
    rate = ParkingRate(
        vehicle_type=VehicleType.FOUR_WHEELER,
        base_rate=Decimal("30.00"),
        base_hours=2,
        hourly_rate=Decimal("20.00"),
        daily_max_rate=Decimal("150.00"),
        is_active=True,
    )

    # 0 min -> minimum 1 hour -> base_rate
    assert calculate_parking_fee(0, rate) == Decimal("30.00")
    # 90 min -> 2 hours -> within base_hours
    assert calculate_parking_fee(90, rate) == Decimal("30.00")
    # 121 min -> 3 hours -> base + 1 extra hour = 50.00
    assert calculate_parking_fee(121, rate) == Decimal("50.00")
    # 600 min -> 10 hours -> 30 + 8*20 = 190 -> capped at daily_max_rate 150.00
    assert calculate_parking_fee(600, rate) == Decimal("150.00")


def test_payment_processing_failure_and_dashboard_stats(
    client: TestClient, db_session: Session, seeded_rates
):
    client.post(
        "/api/v1/slots",
        json={"slot_number": "E-101", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    )
    client.post(
        "/api/v1/slots",
        json={"slot_number": "E-102", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    )

    entry = client.post(
        "/api/v1/parking/entry",
        json={"registration_number": "TN09AB4321", "vehicle_type": "FOUR_WHEELER"},
    ).json()
    session_id = entry["id"]

    # Backdate 65 minutes -> 2 hours -> 30 + 20 = 50.00
    session_row = db_session.get(ParkingSession, session_id)
    session_row.entry_time = utc_now() - timedelta(minutes=65)
    db_session.commit()

    exit_data = client.post(
        "/api/v1/parking/exit", json={"session_id": session_id}
    ).json()
    assert exit_data["calculated_fee"] == "50.00"

    # Dashboard should show 1 pending payment of 50.00 and 0 revenue
    stats_before = client.get("/api/v1/dashboard/stats").json()
    assert stats_before["total_slots"] == 2
    assert stats_before["available_slots"] == 2
    assert stats_before["pending_payments_count"] == 1
    assert stats_before["pending_payments_amount"] == "50.00"
    assert stats_before["total_revenue"] == "0.00"

    # Record a failed payment attempt
    fail_resp = client.post(
        "/api/v1/payments/fail",
        json={
            "session_id": session_id,
            "payment_method": "ONLINE",
            "failure_reason": "Gateway timeout",
        },
    )
    assert fail_resp.status_code == 201
    assert fail_resp.json()["status"] == "FAILED"
    assert fail_resp.json()["paid_at"] is None

    # Complete payment
    pay_resp = client.post(
        "/api/v1/payments",
        json={"session_id": session_id, "payment_method": "UPI"},
    )
    assert pay_resp.status_code == 201
    assert pay_resp.json()["status"] == "PAID"
    assert pay_resp.json()["amount"] == "50.00"

    # Duplicate payment must be rejected
    dup_pay = client.post(
        "/api/v1/payments",
        json={"session_id": session_id, "payment_method": "CASH"},
    )
    assert dup_pay.status_code == 409

    # Dashboard should now reflect 50.00 revenue and 0 pending payments
    stats_after = client.get("/api/v1/dashboard/stats").json()
    assert stats_after["total_revenue"] == "50.00"
    assert stats_after["revenue_today"] == "50.00"
    assert stats_after["pending_payments_count"] == 0
    assert stats_after["completed_sessions_today"] == 1
