"""Tests for administrator authentication, protected routes, slot selection, and exit preview."""

from datetime import timedelta

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.database import Base, build_engine, get_db, utc_now
from app.core.security import decode_access_token, hash_password
from app.main import create_app
from app.models.admin_user import AdminUser
from app.models.parking_session import ParkingSession


def _make_unauthenticated_client(tmp_path):
    engine = build_engine(f"sqlite+pysqlite:///{tmp_path / 'auth.db'}", echo=False)
    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )

    with factory() as db:
        db.add(
            AdminUser(
                email="admin@parking.local",
                full_name="Parking Admin",
                password_hash=hash_password("StrongPass123!"),
                is_active=True,
            )
        )
        db.commit()

    app = create_app()

    def _override_get_db():
        db = factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    return engine, factory, TestClient(app)


def test_protected_endpoints_reject_unauthenticated_requests(tmp_path):
    engine, _factory, client = _make_unauthenticated_client(tmp_path)
    try:
        with client:
            assert client.get("/health").status_code == 200
            assert client.get("/api/v1/dashboard/stats").status_code == 401
            assert client.get("/api/v1/slots").status_code == 401
            assert client.get("/api/v1/parking/rates").status_code == 401
            assert client.post("/api/v1/parking/entry", json={}).status_code == 401
            assert client.get("/api/v1/auth/me").status_code == 401
    finally:
        engine.dispose()


def test_admin_login_success_failure_me_and_logout(tmp_path):
    engine, _factory, client = _make_unauthenticated_client(tmp_path)
    try:
        with client:
            bad = client.post(
                "/api/v1/auth/login",
                json={"email": "admin@parking.local", "password": "WrongPassword"},
            )
            assert bad.status_code == 401

            ok = client.post(
                "/api/v1/auth/login",
                json={"email": "ADMIN@parking.local", "password": "StrongPass123!"},
            )
            assert ok.status_code == 200
            body = ok.json()
            assert body["token_type"] == "bearer"
            assert body["admin"]["email"] == "admin@parking.local"
            token = body["access_token"]

            headers = {"Authorization": f"Bearer {token}"}
            me = client.get("/api/v1/auth/me", headers=headers)
            assert me.status_code == 200
            assert me.json()["email"] == "admin@parking.local"

            stats = client.get("/api/v1/dashboard/stats", headers=headers)
            assert stats.status_code == 200

            logout = client.post("/api/v1/auth/logout", headers=headers)
            assert logout.status_code == 200
            assert logout.json()["status"] == "logged_out"
    finally:
        engine.dispose()


def test_explicit_slot_selection_and_exit_preview(
    client: TestClient, db_session: Session, seeded_rates
):
    s1 = client.post(
        "/api/v1/slots",
        json={"slot_number": "A-01", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    ).json()
    s2 = client.post(
        "/api/v1/slots",
        json={"slot_number": "A-02", "floor": "1", "vehicle_type": "FOUR_WHEELER"},
    ).json()

    # Explicitly select slot A-02 instead of A-01
    entry = client.post(
        "/api/v1/parking/entry",
        json={
            "registration_number": "MH12SEL001",
            "vehicle_type": "FOUR_WHEELER",
            "slot_id": s2["id"],
        },
    )
    assert entry.status_code == 201
    session_id = entry.json()["id"]
    assert entry.json()["slot"]["id"] == s2["id"]

    # Attempting to assign another vehicle to occupied slot A-02 must fail with 409
    conflict = client.post(
        "/api/v1/parking/entry",
        json={
            "registration_number": "MH12SEL002",
            "vehicle_type": "FOUR_WHEELER",
            "slot_id": s2["id"],
        },
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "SLOT_UNAVAILABLE"

    # Backdate entry_time by 130 minutes (3 billable hours -> 30 + 2*20 = 70.00)
    session_row = db_session.get(ParkingSession, session_id)
    session_row.entry_time = utc_now() - timedelta(minutes=130)
    db_session.commit()

    preview = client.get(f"/api/v1/parking/sessions/{session_id}/exit-preview")
    assert preview.status_code == 200
    assert preview.json()["estimated_fee"] == "70.00"
    assert preview.json()["slot_number"] == "A-02"
    # Slot A-01 is still untouched and available
    assert client.get(f"/api/v1/slots/{s1['id']}").json()["status"] == "AVAILABLE"


def test_production_requires_non_default_jwt_secret():
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(ENVIRONMENT="production")

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(
            ENVIRONMENT="production",
            JWT_SECRET_KEY="dev-secret-change-in-production",
        )

    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(ENVIRONMENT="production", JWT_SECRET_KEY="   ")

    ok = Settings(
        ENVIRONMENT="production",
        JWT_SECRET_KEY="prod-strong-random-secret-key-2026",
    )
    assert ok.environment == "production"


def test_decode_access_token_rejects_unexpected_algorithm():
    import base64
    import hashlib
    import hmac
    import json
    import time
    from app.core.config import get_settings

    settings = get_settings()
    for bad_alg in ("none", "HS512", "RS256", None):
        header_obj = {"typ": "JWT"}
        if bad_alg is not None:
            header_obj["alg"] = bad_alg
        payload_obj = {
            "sub": "admin@parking.local",
            "uid": 1,
            "iat": int(time.time()),
            "exp": int(time.time()) + 300,
        }
        h_b64 = base64.urlsafe_b64encode(
            json.dumps(header_obj).encode("utf-8")
        ).rstrip(b"=").decode("ascii")
        p_b64 = base64.urlsafe_b64encode(
            json.dumps(payload_obj).encode("utf-8")
        ).rstrip(b"=").decode("ascii")
        sig = hmac.new(
            settings.jwt_secret_key.encode("utf-8"),
            f"{h_b64}.{p_b64}".encode("ascii"),
            hashlib.sha256,
        ).digest()
        s_b64 = base64.urlsafe_b64encode(sig).rstrip(b"=").decode("ascii")

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(f"{h_b64}.{p_b64}.{s_b64}")
        assert exc_info.value.status_code == 401
