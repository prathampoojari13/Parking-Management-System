"""ParkingRate SQLAlchemy model."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, DateTime, Enum, Integer, Numeric, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, utc_now
from app.models.enums import VehicleType


class ParkingRate(Base):
    """Configurable parking rate per vehicle type."""

    __tablename__ = "parking_rates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    vehicle_type: Mapped[VehicleType] = mapped_column(
        Enum(VehicleType, name="vehicle_type_enum"),
        unique=True,
        nullable=False,
        index=True,
    )
    base_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    base_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    daily_max_rate: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
        server_default=func.now(),
    )

    __table_args__ = (
        CheckConstraint("base_rate >= 0", name="ck_parking_rates_base_rate_non_negative"),
        CheckConstraint("base_hours >= 1", name="ck_parking_rates_base_hours_positive"),
        CheckConstraint("hourly_rate >= 0", name="ck_parking_rates_hourly_rate_non_negative"),
        CheckConstraint(
            "daily_max_rate IS NULL OR daily_max_rate >= 0",
            name="ck_parking_rates_daily_max_non_negative",
        ),
    )
