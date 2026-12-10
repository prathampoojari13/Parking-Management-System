"""Tests for database URL normalization and SQLAlchemy engine driver selection."""

from app.core.config import Settings, normalize_database_url
from app.core.database import build_engine


def test_normalize_database_url_converts_postgres_and_postgresql_schemes():
    assert (
        normalize_database_url(
            "postgres://user:pass@ep-demo.neon.tech/neondb?sslmode=require"
        )
        == "postgresql+psycopg://user:pass@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url(
            "postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require&channel_binding=require"
        )
        == "postgresql+psycopg://user:pass@ep-demo.neon.tech/neondb?sslmode=require&channel_binding=require"
    )
    assert (
        normalize_database_url(
            "postgresql+psycopg2://user:pass@localhost:5434/parking_db"
        )
        == "postgresql+psycopg://user:pass@localhost:5434/parking_db"
    )


def test_normalize_database_url_preserves_psycopg_and_sqlite():
    pg_url = "postgresql+psycopg://user:pass@localhost:5434/parking_db"
    sqlite_url = "sqlite+pysqlite:///./test_parking.db"

    assert normalize_database_url(pg_url) == pg_url
    assert normalize_database_url(sqlite_url) == sqlite_url


def test_settings_normalizes_database_url_from_env():
    settings = Settings(
        DATABASE_URL="postgresql://user:pass@ep-demo.neon.tech/neondb?sslmode=require"
    )
    assert (
        settings.database_url
        == "postgresql+psycopg://user:pass@ep-demo.neon.tech/neondb?sslmode=require"
    )


def test_build_engine_selects_psycopg_v3_driver_for_bare_postgresql_url():
    engine = build_engine(
        "postgresql://user:pass@localhost:5434/parking_db?sslmode=require"
    )
    try:
        assert engine.dialect.name == "postgresql"
        assert engine.dialect.driver == "psycopg"
        assert engine.url.port == 5434
        assert engine.url.query.get("sslmode") == "require"
    finally:
        engine.dispose()
