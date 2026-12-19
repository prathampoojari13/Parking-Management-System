"""Pytest fixtures for Parking Management System backend tests."""

import os
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

# Force SQLite before importing application modules so tests run self-contained.
_BOOTSTRAP_DB = Path("./test_bootstrap_ignore.db").resolve()
os.environ["DATABASE_URL"] = f"sqlite+pysqlite:///{_BOOTSTRAP_DB}"

from app.core.database import Base, build_engine, get_db  # noqa: E402
from app.core.security import get_current_admin  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.admin_user import AdminUser  # noqa: E402


@pytest.fixture(scope="function")
def db_engine(tmp_path: Path):
    """Create a fresh SQLite database engine per test function."""
    db_file = tmp_path / "test_parking.db"
    url = f"sqlite+pysqlite:///{db_file}"
    engine = build_engine(database_url=url, echo=False)
    Base.metadata.create_all(bind=engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture(scope="function")
def db_session_factory(db_engine):
    """Return a sessionmaker bound to the test engine."""
    return sessionmaker(
        bind=db_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )


@pytest.fixture(scope="function")
def db_session(db_session_factory) -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for direct service/model assertions."""
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def client(db_session_factory) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test database."""
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def _override_admin() -> AdminUser:
        return AdminUser(
            id=1,
            email="admin@test.local",
            full_name="Test Admin",
            password_hash="test",
            is_active=True,
        )

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_current_admin] = _override_admin
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture(scope="function")
def seeded_rates(client: TestClient) -> dict:
    """Seed default parking rates for all vehicle types."""
    rates = [
        {
            "vehicle_type": "TWO_WHEELER",
            "base_rate": "10.00",
            "base_hours": 1,
            "hourly_rate": "5.00",
            "daily_max_rate": "60.00",
            "is_active": True,
        },
        {
            "vehicle_type": "FOUR_WHEELER",
            "base_rate": "30.00",
            "base_hours": 1,
            "hourly_rate": "20.00",
            "daily_max_rate": "200.00",
            "is_active": True,
        },
        {
            "vehicle_type": "EV",
            "base_rate": "25.00",
            "base_hours": 1,
            "hourly_rate": "15.00",
            "daily_max_rate": "150.00",
            "is_active": True,
        },
        {
            "vehicle_type": "HEAVY",
            "base_rate": "50.00",
            "base_hours": 1,
            "hourly_rate": "30.00",
            "daily_max_rate": "300.00",
            "is_active": True,
        },
    ]
    created = {}
    for rate in rates:
        resp = client.put("/api/v1/parking/rates", json=rate)
        assert resp.status_code == 200
        created[rate["vehicle_type"]] = resp.json()
    return created
