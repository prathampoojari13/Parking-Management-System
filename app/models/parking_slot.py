"""ParkingSlot SQLAlchemy model."""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utc_now
from app.models.enums import SlotStatus, VehicleType


class ParkingSlot(Base):
    """Represents a physical parking slot."""

    __tablename__ = "parking_slots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slot_number: Mapped[str] = mapped_column(
        String(32), unique=True, nullable=False, index=True
    )
    floor: Mapped[str] = mapped_column(String(32), nullable=False, default="G")
    vehicle_type: Mapped[VehicleType] = mapped_column(
        Enum(VehicleType, name="vehicle_type_enum"), nullable=False, index=True
    )
    status: Mapped[SlotStatus] = mapped_column(
        Enum(SlotStatus, name="slot_status_enum"),
        nullable=False,
        default=SlotStatus.AVAILABLE,
        index=True,
    )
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

    sessions: Mapped[list["ParkingSession"]] = relationship(
        "ParkingSession", back_populates="slot"
    )

    __table_args__ = (
        Index(
            "ix_parking_slots_type_status_active",
            "vehicle_type",
            "status",
            "is_active",
        ),
    )
