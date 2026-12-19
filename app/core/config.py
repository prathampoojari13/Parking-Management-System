"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the installed psycopg (v3) driver.

    Hosted providers (Render, Neon, etc.) often supply ``postgres://`` or
    ``postgresql://`` URLs, which SQLAlchemy otherwise routes to ``psycopg2``.
    Preserves query parameters such as ``sslmode=require`` and SQLite URLs.
    """
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    if cleaned.startswith("postgresql+psycopg2://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql+psycopg2://") :]
    return cleaned


class Settings(BaseSettings):
    """Application settings with environment variable support."""

    app_name: str = Field(default="Parking Management System", alias="APP_NAME")
    app_version: str = Field(default="1.0.0", alias="APP_VERSION")
    debug: bool = Field(default=False, alias="DEBUG")
    environment: str = Field(default="development", alias="ENVIRONMENT")
    api_v1_prefix: str = Field(default="/api/v1", alias="API_V1_PREFIX")
    timezone: str = Field(default="UTC", alias="TIMEZONE")
    cors_origins: list[str] = Field(
        default=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ],
        alias="CORS_ORIGINS",
    )
    cors_origin_regex: str | None = Field(
        default=r"https://.*\.vercel\.app",
        alias="CORS_ORIGIN_REGEX",
    )

    database_url: str = Field(
        default="postgresql+psycopg://postgres:postgres@localhost:5432/parking_db",
        alias="DATABASE_URL",
    )

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        if isinstance(value, str):
            return normalize_database_url(value)
        return value
    db_pool_size: int = Field(default=5, alias="DB_POOL_SIZE")
    db_max_overflow: int = Field(default=10, alias="DB_MAX_OVERFLOW")
    db_echo: bool = Field(default=False, alias="DB_ECHO")

    # Authentication (set JWT_SECRET_KEY, ADMIN_EMAIL, ADMIN_PASSWORD in environment)
    jwt_secret_key: str = Field(
        default="dev-secret-change-in-production",
        alias="JWT_SECRET_KEY",
    )
    jwt_expire_minutes: int = Field(default=480, alias="JWT_EXPIRE_MINUTES")
    admin_email: str | None = Field(default=None, alias="ADMIN_EMAIL")
    admin_password: str | None = Field(default=None, alias="ADMIN_PASSWORD")
    admin_full_name: str = Field(
        default="Parking Administrator", alias="ADMIN_FULL_NAME"
    )

    @model_validator(mode="after")
    def _validate_production_jwt_secret(self) -> "Settings":
        if self.environment.strip().lower() == "production":
            secret = self.jwt_secret_key.strip()
            if (
                not secret
                or secret == "dev-secret-change-in-production"
                or len(secret) < 16
            ):
                raise ValueError(
                    "JWT_SECRET_KEY must be set to a strong non-default secret "
                    "(at least 16 characters) when ENVIRONMENT=production."
                )
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
