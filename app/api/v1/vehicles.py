"""API routes for vehicles."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import VehicleType
from app.schemas.vehicle import VehicleCreate, VehicleResponse
from app.services import vehicle_service

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


@router.post(
    "",
    response_model=VehicleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new vehicle",
)
def register_vehicle(
    payload: VehicleCreate,
    db: Session = Depends(get_db),
) -> VehicleResponse:
    return vehicle_service.register_vehicle(db, payload)


@router.get(
    "",
    response_model=list[VehicleResponse],
    summary="List or search registered vehicles",
)
def list_vehicles(
    registration_number: str | None = Query(default=None),
    vehicle_type: VehicleType | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[VehicleResponse]:
    return vehicle_service.list_vehicles(
        db, registration_number=registration_number, vehicle_type=vehicle_type
    )


@router.get(
    "/{registration_number}",
    response_model=VehicleResponse,
    summary="Get vehicle by registration number",
)
def get_vehicle(
    registration_number: str,
    db: Session = Depends(get_db),
) -> VehicleResponse:
    return vehicle_service.get_vehicle_by_registration(db, registration_number)
