"""Tests for the read-only GET /health/db diagnostic endpoint."""

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import Base, build_engine, get_db
from app.main import create_app


def _make_client(session_factory):
    app = create_app()

    def _override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    return TestClient(app)


def test_health_db_connected_with_full_schema(tmp_path):
    engine = build_engine(f"sqlite+pysqlite:///{tmp_path / 'full.db'}", echo=False)
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(
            text("CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL)")
        )
        conn.execute(
            text("INSERT INTO alembic_version (version_num) VALUES ('8a3ef87e364a')")
        )

    factory = sessionmaker(bind=engine, class_=Session)
    try:
        with _make_client(factory) as client:
            resp = client.get("/health/db")
        assert resp.status_code == 200
        assert resp.json() == {
            "status": "ok",
            "database": "connected",
            "schema_initialized": True,
            "alembic_version_table_exists": True,
            "parking_slots_table_exists": True,
            "alembic_revision": "8a3ef87e364a",
        }
    finally:
        engine.dispose()


def test_health_db_missing_alembic_version_table(tmp_path):
    engine = build_engine(
        f"sqlite+pysqlite:///{tmp_path / 'no_alembic.db'}", echo=False
    )
    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(bind=engine, class_=Session)
    try:
        with _make_client(factory) as client:
            resp = client.get("/health/db")
        assert resp.status_code == 200
        assert resp.json() == {
            "status": "ok",
            "database": "connected",
            "schema_initialized": False,
            "alembic_version_table_exists": False,
            "parking_slots_table_exists": True,
            "alembic_revision": None,
        }
    finally:
        engine.dispose()


def test_health_db_missing_parking_slots_table(tmp_path):
    engine = build_engine(f"sqlite+pysqlite:///{tmp_path / 'empty.db'}", echo=False)
    with engine.begin() as conn:
        conn.execute(
            text("CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL)")
        )
    factory = sessionmaker(bind=engine, class_=Session)
    try:
        with _make_client(factory) as client:
            resp = client.get("/health/db")
        assert resp.status_code == 200
        assert resp.json() == {
            "status": "ok",
            "database": "connected",
            "schema_initialized": False,
            "alembic_version_table_exists": True,
            "parking_slots_table_exists": False,
            "alembic_revision": None,
        }
    finally:
        engine.dispose()


def test_health_db_connection_failure_returns_503_without_secrets():
    app = create_app()

    class _BrokenSession:
        def execute(self, *_args, **_kwargs):
            raise OperationalError(
                "SELECT 1",
                {},
                Exception(
                    "connection failed: postgresql+psycopg://secret_user:secret_pass@secret-host.neon.tech/db"
                ),
            )

        def close(self):
            pass

    def _override_broken():
        yield _BrokenSession()

    app.dependency_overrides[get_db] = _override_broken
    with TestClient(app) as client:
        resp = client.get("/health/db")

    assert resp.status_code == 503
    data = resp.json()
    assert data == {
        "status": "error",
        "database": "unreachable",
        "schema_initialized": False,
        "alembic_version_table_exists": False,
        "parking_slots_table_exists": False,
        "alembic_revision": None,
        "error_type": "OperationalError",
    }
    raw_body = resp.text
    assert "secret_user" not in raw_body
    assert "secret_pass" not in raw_body
    assert "secret-host.neon.tech" not in raw_body
    assert "SELECT 1" not in raw_body


def test_cors_allows_vercel_preview_and_production_origins():
    app = create_app()
    with TestClient(app) as client:
        resp = client.options(
            "/api/v1/dashboard/stats",
            headers={
                "Origin": "https://parking-management-system.vercel.app",
                "Access-Control-Request-Method": "GET",
            },
        )
    assert resp.status_code == 200
    assert (
        resp.headers.get("access-control-allow-origin")
        == "https://parking-management-system.vercel.app"
    )
