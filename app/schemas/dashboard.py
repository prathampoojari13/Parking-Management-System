"""Pydantic schemas for dashboard statistics."""

from decimal import Decimal

from pydantic import BaseModel

from app.models.enums import VehicleType


class VehicleTypeSlotStats(BaseModel):
    """Slot availability breakdown for a vehicle type."""

    vehicle_type: VehicleType
    total: int
    available: int
    occupied: int
    maintenance: int


class DashboardStatsResponse(BaseModel):
    """Real-time parking dashboard statistics computed from database queries."""

    total_slots: int
    available_slots: int
    occupied_slots: int
    maintenance_slots: int
    occupancy_rate_percent: float
    active_sessions: int
    completed_sessions_today: int
    total_completed_sessions: int
    total_revenue: Decimal
    revenue_today: Decimal
    pending_payments_count: int
    pending_payments_amount: Decimal
    slots_by_vehicle_type: list[VehicleTypeSlotStats]
