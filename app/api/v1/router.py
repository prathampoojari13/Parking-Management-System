"""Version 1 API router aggregation."""

from fastapi import APIRouter

from app.api.v1 import dashboard, parking, payments, slots, vehicles

api_v1_router = APIRouter()
api_v1_router.include_router(slots.router)
api_v1_router.include_router(vehicles.router)
api_v1_router.include_router(parking.router)
api_v1_router.include_router(payments.router)
api_v1_router.include_router(dashboard.router)
