"""API routes for dashboard statistics."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.dashboard import DashboardStatsResponse
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "/stats",
    response_model=DashboardStatsResponse,
    summary="Get real-time parking dashboard statistics",
)
def get_dashboard_stats(db: Session = Depends(get_db)) -> DashboardStatsResponse:
    return dashboard_service.get_dashboard_stats(db)
