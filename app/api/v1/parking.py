"""API routes for parking entry, exit, sessions, and rates."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import SessionStatus
from app.schemas.parking import (
    ParkingEntryRequest,
    ParkingExitPreviewResponse,
    ParkingExitRequest,
    ParkingSessionResponse,
)
from app.schemas.rate import ParkingRateResponse, ParkingRateUpsert
from app.services import parking_service, rate_service

router = APIRouter(prefix="/parking", tags=["Parking Operations"])


@router.post(
    "/entry",
    response_model=ParkingSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register vehicle entry with automatic slot allocation",
)
def vehicle_entry(
    payload: ParkingEntryRequest,
    db: Session = Depends(get_db),
) -> ParkingSessionResponse:
    return parking_service.register_entry(db, payload)


@router.post(
    "/exit",
    response_model=ParkingSessionResponse,
    status_code=status.HTTP_200_OK,
    summary="Register vehicle exit, calculate fee, and release slot",
)
def vehicle_exit(
    payload: ParkingExitRequest,
    db: Session = Depends(get_db),
) -> ParkingSessionResponse:
    return parking_service.register_exit(db, payload)


@router.get(
    "/sessions",
    response_model=list[ParkingSessionResponse],
    summary="List parking sessions and search by vehicle registration number",
)
def list_sessions(
    registration_number: str | None = Query(default=None),
    session_status: SessionStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[ParkingSessionResponse]:
    return parking_service.list_sessions(
        db,
        registration_number=registration_number,
        status=session_status,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/sessions/{session_id}",
    response_model=ParkingSessionResponse,
    summary="Get a parking session by ID",
)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
) -> ParkingSessionResponse:
    return parking_service.get_session(db, session_id)


@router.get(
    "/sessions/{session_id}/exit-preview",
    response_model=ParkingExitPreviewResponse,
    summary="Preview backend-calculated parking duration and charge before exit",
)
def preview_exit(
    session_id: int,
    db: Session = Depends(get_db),
) -> ParkingExitPreviewResponse:
    return parking_service.preview_exit(db, session_id)


@router.put(
    "/rates",
    response_model=ParkingRateResponse,
    status_code=status.HTTP_200_OK,
    summary="Create or update parking rate for a vehicle type",
)
@router.post(
    "/rates",
    response_model=ParkingRateResponse,
    status_code=status.HTTP_200_OK,
    summary="Create or update parking rate for a vehicle type",
)
def upsert_rate(
    payload: ParkingRateUpsert,
    db: Session = Depends(get_db),
) -> ParkingRateResponse:
    return rate_service.upsert_rate(db, payload)


@router.get(
    "/rates",
    response_model=list[ParkingRateResponse],
    summary="List configured parking rates",
)
def list_rates(
    active_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[ParkingRateResponse]:
    return rate_service.list_rates(db, active_only=active_only)
