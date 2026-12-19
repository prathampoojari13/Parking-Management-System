"""FastAPI application entry point."""

from contextlib import asynccontextmanager
import logging

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import register_exception_handlers
from scripts.provision_admin import provision_admin_from_env

logger = logging.getLogger(__name__)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    try:
        provision_admin_from_env()
    except SQLAlchemyError as exc:
        logger.warning("Skipping env admin provisioning during startup: %s", type(exc).__name__)
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        debug=settings.debug,
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=_lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)
    app.include_router(api_v1_router, prefix=settings.api_v1_prefix)

    @app.get("/health", tags=["Health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": settings.app_name}

    @app.get("/health/db", tags=["Health"])
    def database_health_check(db: Session = Depends(get_db)):
        """Read-only diagnostic check for database connectivity and schema state."""
        try:
            db.execute(text("SELECT 1"))
            connection = db.connection()
            inspector = inspect(connection)
            alembic_exists = inspector.has_table("alembic_version")
            slots_exists = inspector.has_table("parking_slots")

            alembic_revision: str | None = None
            if alembic_exists:
                alembic_revision = db.scalar(
                    text("SELECT version_num FROM alembic_version LIMIT 1")
                )
        except SQLAlchemyError as exc:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={
                    "status": "error",
                    "database": "unreachable",
                    "schema_initialized": False,
                    "alembic_version_table_exists": False,
                    "parking_slots_table_exists": False,
                    "alembic_revision": None,
                    "error_type": type(exc).__name__,
                },
            )

        return {
            "status": "ok",
            "database": "connected",
            "schema_initialized": alembic_exists and slots_exists,
            "alembic_version_table_exists": alembic_exists,
            "parking_slots_table_exists": slots_exists,
            "alembic_revision": alembic_revision,
        }

    return app


app = create_app()
