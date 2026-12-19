"""Version 1 API router aggregation."""

from fastapi import APIRouter, Depends

from app.api.v1 import auth, dashboard, parking, payments, slots, vehicles
from app.core.security import get_current_admin

api_v1_router = APIRouter()
api_v1_router.include_router(auth.router)

_protected = [Depends(get_current_admin)]
api_v1_router.include_router(slots.router, dependencies=_protected)
api_v1_router.include_router(vehicles.router, dependencies=_protected)
api_v1_router.include_router(parking.router, dependencies=_protected)
api_v1_router.include_router(payments.router, dependencies=_protected)
api_v1_router.include_router(dashboard.router, dependencies=_protected)
