"""Fixtures for PostgreSQL integration tests.

These tests are strictly isolated from the regular SQLite unit/API test suite
and require an explicit PostgreSQL TEST_DATABASE_URL pointing to a dedicated
test database (never the development or production database).
"""

import os
from collections.abc import Generator

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import build_engine, get_db
from app.core.security import get_current_admin
from app.main import create_app
from app.models.admin_user import AdminUser


def _resolve_postgres_test_url() -> str:
    """Resolve and validate TEST_DATABASE_URL for PostgreSQL integration tests."""
    env_url = os.environ.get("TEST_DATABASE_URL")
    if not env_url and os.path.exists(".env"):
        env_url = dotenv_values(".env").get("TEST_DATABASE_URL")

    if not env_url or not env_url.startswith("postgresql"):
        pytest.skip(
            "PostgreSQL integration tests skipped: set TEST_DATABASE_URL to a "
            "dedicated PostgreSQL test database (e.g. .../parking_test_db)."
        )

    parsed = make_url(env_url)
    db_name = (parsed.database or "").lower()
    if not db_name or db_name in {"postgres", "parking_db"} or "test" not in db_name:
        raise RuntimeError(
            f"Safety check failed: TEST_DATABASE_URL database '{parsed.database}' "
            "must be a dedicated test database (name must contain 'test' and must "
            "not be 'parking_db' or 'postgres')."
        )
    return env_url


@pytest.fixture(scope="session")
def pg_test_url() -> str:
    """Validated PostgreSQL test database URL."""
    return _resolve_postgres_test_url()


@pytest.fixture(scope="session")
def pg_alembic_schema(pg_test_url: str) -> Generator[None, None, None]:
    """Apply Alembic migrations to the dedicated PostgreSQL test database."""
    alembic_cfg = Config("alembic.ini")
    alembic_cfg.set_main_option("sqlalchemy.url", pg_test_url)

    prev_db_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = pg_test_url
    try:
        # Clear any cached settings so alembic/env.py picks up pg_test_url
        from app.core.config import get_settings

        get_settings.cache_clear()
        command.downgrade(alembic_cfg, "base")
        command.upgrade(alembic_cfg, "head")
        yield
        command.downgrade(alembic_cfg, "base")
    finally:
        if prev_db_url is not None:
            os.environ["DATABASE_URL"] = prev_db_url
        else:
            os.environ.pop("DATABASE_URL", None)
        from app.core.config import get_settings

        get_settings.cache_clear()


@pytest.fixture(scope="session")
def pg_engine(pg_test_url: str, pg_alembic_schema):
    """Create a SQLAlchemy engine connected to the migrated PostgreSQL test DB."""
    engine = build_engine(database_url=pg_test_url, echo=False)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture(scope="function")
def pg_session_factory(pg_engine):
    """Truncate all domain tables before and after each test for clean isolation."""
    factory = sessionmaker(
        bind=pg_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )

    def _truncate_all() -> None:
        with pg_engine.begin() as conn:
            conn.execute(
                text(
                    "TRUNCATE TABLE payments, parking_sessions, parking_rates, "
                    "vehicles, parking_slots RESTART IDENTITY CASCADE"
                )
            )

    _truncate_all()
    try:
        yield factory
    finally:
        _truncate_all()


@pytest.fixture(scope="function")
def pg_session(pg_session_factory) -> Generator[Session, None, None]:
    """Provide a PostgreSQL SQLAlchemy session for direct service/DB assertions."""
    session = pg_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def pg_client(pg_session_factory) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the PostgreSQL test database."""
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        db = pg_session_factory()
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
def pg_seeded_rates(pg_client: TestClient) -> dict:
    """Seed parking rates in the PostgreSQL test database."""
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
        resp = pg_client.put("/api/v1/parking/rates", json=rate)
        assert resp.status_code == 200
        created[rate["vehicle_type"]] = resp.json()
    return created
