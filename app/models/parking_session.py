"""ParkingSession SQLAlchemy model."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, utc_now
from app.models.enums import SessionStatus


class ParkingSession(Base):
    """Represents a vehicle's parking stay in an allocated slot."""

    __tablename__ = "parking_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    vehicle_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("vehicles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    slot_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("parking_slots.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    entry_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=func.now(),
        index=True,
    )
    exit_time: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[SessionStatus] = mapped_column(
        Enum(SessionStatus, name="session_status_enum"),
        nullable=False,
        default=SessionStatus.ACTIVE,
        index=True,
    )
    duration_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    calculated_fee: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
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

    vehicle: Mapped["Vehicle"] = relationship("Vehicle", back_populates="sessions")
    slot: Mapped["ParkingSlot"] = relationship("ParkingSlot", back_populates="sessions")
    payments: Mapped[list["Payment"]] = relationship(
        "Payment", back_populates="session", order_by="Payment.created_at.desc()"
    )

    __table_args__ = (
        CheckConstraint(
            "duration_minutes IS NULL OR duration_minutes >= 0",
            name="ck_parking_sessions_duration_non_negative",
        ),
        CheckConstraint(
            "calculated_fee IS NULL OR calculated_fee >= 0",
            name="ck_parking_sessions_fee_non_negative",
        ),
        Index(
            "uq_active_vehicle_session",
            "vehicle_id",
            unique=True,
            postgresql_where=text("status = 'ACTIVE'"),
            sqlite_where=text("status = 'ACTIVE'"),
        ),
        Index(
            "uq_active_slot_session",
            "slot_id",
            unique=True,
            postgresql_where=text("status = 'ACTIVE'"),
            sqlite_where=text("status = 'ACTIVE'"),
        ),
    )
