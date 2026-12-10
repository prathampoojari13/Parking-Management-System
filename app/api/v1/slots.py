"""API routes for parking slots."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import SlotStatus, VehicleType
from app.schemas.slot import ParkingSlotCreate, ParkingSlotResponse, ParkingSlotUpdate
from app.services import slot_service

router = APIRouter(prefix="/slots", tags=["Parking Slots"])


@router.post(
    "",
    response_model=ParkingSlotResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new parking slot",
)
def create_slot(
    payload: ParkingSlotCreate,
    db: Session = Depends(get_db),
) -> ParkingSlotResponse:
    return slot_service.create_slot(db, payload)


@router.get(
    "",
    response_model=list[ParkingSlotResponse],
    summary="List parking slots with optional filters",
)
def list_slots(
    slot_status: SlotStatus | None = Query(default=None, alias="status"),
    vehicle_type: VehicleType | None = Query(default=None),
    floor: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ParkingSlotResponse]:
    return slot_service.list_slots(
        db,
        status=slot_status,
        vehicle_type=vehicle_type,
        floor=floor,
        is_active=is_active,
    )


@router.get(
    "/available",
    response_model=list[ParkingSlotResponse],
    summary="List available parking slots",
)
def list_available_slots(
    vehicle_type: VehicleType | None = Query(default=None),
    floor: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ParkingSlotResponse]:
    return slot_service.list_slots(
        db,
        status=SlotStatus.AVAILABLE,
        vehicle_type=vehicle_type,
        floor=floor,
        is_active=True,
    )


@router.get(
    "/occupied",
    response_model=list[ParkingSlotResponse],
    summary="List occupied parking slots",
)
def list_occupied_slots(
    vehicle_type: VehicleType | None = Query(default=None),
    floor: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ParkingSlotResponse]:
    return slot_service.list_slots(
        db,
        status=SlotStatus.OCCUPIED,
        vehicle_type=vehicle_type,
        floor=floor,
    )


@router.get(
    "/{slot_id}",
    response_model=ParkingSlotResponse,
    summary="Get a parking slot by ID",
)
def get_slot(slot_id: int, db: Session = Depends(get_db)) -> ParkingSlotResponse:
    return slot_service.get_slot(db, slot_id)


@router.patch(
    "/{slot_id}",
    response_model=ParkingSlotResponse,
    summary="Update a parking slot",
)
def update_slot(
    slot_id: int,
    payload: ParkingSlotUpdate,
    db: Session = Depends(get_db),
) -> ParkingSlotResponse:
    return slot_service.update_slot(db, slot_id, payload)
