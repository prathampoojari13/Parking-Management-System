"""initial_schema

Revision ID: 8a3ef87e364a
Revises:
Create Date: 2026-12-10 15:47:40.587712

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = "8a3ef87e364a"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


vehicle_type_enum = sa.Enum(
    "TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY", name="vehicle_type_enum"
).with_variant(
    postgresql.ENUM(
        "TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY", name="vehicle_type_enum", create_type=False
    ),
    "postgresql",
)

slot_status_enum = sa.Enum(
    "AVAILABLE", "OCCUPIED", "MAINTENANCE", name="slot_status_enum"
).with_variant(
    postgresql.ENUM(
        "AVAILABLE", "OCCUPIED", "MAINTENANCE", name="slot_status_enum", create_type=False
    ),
    "postgresql",
)

session_status_enum = sa.Enum(
    "ACTIVE", "COMPLETED", "CANCELLED", name="session_status_enum"
).with_variant(
    postgresql.ENUM(
        "ACTIVE", "COMPLETED", "CANCELLED", name="session_status_enum", create_type=False
    ),
    "postgresql",
)

payment_method_enum = sa.Enum(
    "CASH", "CARD", "UPI", "ONLINE", name="payment_method_enum"
).with_variant(
    postgresql.ENUM(
        "CASH", "CARD", "UPI", "ONLINE", name="payment_method_enum", create_type=False
    ),
    "postgresql",
)

payment_status_enum = sa.Enum(
    "PENDING", "PAID", "FAILED", "REFUNDED", name="payment_status_enum"
).with_variant(
    postgresql.ENUM(
        "PENDING", "PAID", "FAILED", "REFUNDED", name="payment_status_enum", create_type=False
    ),
    "postgresql",
)


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        for enum_name, values in [
            ("vehicle_type_enum", ("TWO_WHEELER", "FOUR_WHEELER", "EV", "HEAVY")),
            ("slot_status_enum", ("AVAILABLE", "OCCUPIED", "MAINTENANCE")),
            ("session_status_enum", ("ACTIVE", "COMPLETED", "CANCELLED")),
            ("payment_method_enum", ("CASH", "CARD", "UPI", "ONLINE")),
            ("payment_status_enum", ("PENDING", "PAID", "FAILED", "REFUNDED")),
        ]:
            postgresql.ENUM(*values, name=enum_name).create(bind, checkfirst=True)

    op.create_table(
        "parking_rates",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("vehicle_type", vehicle_type_enum, nullable=False),
        sa.Column("base_rate", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("base_hours", sa.Integer(), nullable=False),
        sa.Column("hourly_rate", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("daily_max_rate", sa.Numeric(precision=10, scale=2), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("base_hours >= 1", name="ck_parking_rates_base_hours_positive"),
        sa.CheckConstraint("base_rate >= 0", name="ck_parking_rates_base_rate_non_negative"),
        sa.CheckConstraint(
            "daily_max_rate IS NULL OR daily_max_rate >= 0",
            name="ck_parking_rates_daily_max_non_negative",
        ),
        sa.CheckConstraint("hourly_rate >= 0", name="ck_parking_rates_hourly_rate_non_negative"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_parking_rates_id"), "parking_rates", ["id"], unique=False)
    op.create_index(op.f("ix_parking_rates_vehicle_type"), "parking_rates", ["vehicle_type"], unique=True)

    op.create_table(
        "parking_slots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("slot_number", sa.String(length=32), nullable=False),
        sa.Column("floor", sa.String(length=32), nullable=False),
        sa.Column("vehicle_type", vehicle_type_enum, nullable=False),
        sa.Column("status", slot_status_enum, nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_parking_slots_id"), "parking_slots", ["id"], unique=False)
    op.create_index(op.f("ix_parking_slots_slot_number"), "parking_slots", ["slot_number"], unique=True)
    op.create_index(op.f("ix_parking_slots_status"), "parking_slots", ["status"], unique=False)
    op.create_index(
        "ix_parking_slots_type_status_active",
        "parking_slots",
        ["vehicle_type", "status", "is_active"],
        unique=False,
    )
    op.create_index(op.f("ix_parking_slots_vehicle_type"), "parking_slots", ["vehicle_type"], unique=False)

    op.create_table(
        "vehicles",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("registration_number", sa.String(length=32), nullable=False),
        sa.Column("vehicle_type", vehicle_type_enum, nullable=False),
        sa.Column("owner_name", sa.String(length=120), nullable=True),
        sa.Column("owner_phone", sa.String(length=20), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_vehicles_id"), "vehicles", ["id"], unique=False)
    op.create_index(op.f("ix_vehicles_registration_number"), "vehicles", ["registration_number"], unique=True)
    op.create_index(op.f("ix_vehicles_vehicle_type"), "vehicles", ["vehicle_type"], unique=False)

    op.create_table(
        "parking_sessions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("slot_id", sa.Integer(), nullable=False),
        sa.Column("entry_time", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("exit_time", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", session_status_enum, nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=True),
        sa.Column("calculated_fee", sa.Numeric(precision=10, scale=2), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "calculated_fee IS NULL OR calculated_fee >= 0",
            name="ck_parking_sessions_fee_non_negative",
        ),
        sa.CheckConstraint(
            "duration_minutes IS NULL OR duration_minutes >= 0",
            name="ck_parking_sessions_duration_non_negative",
        ),
        sa.ForeignKeyConstraint(["slot_id"], ["parking_slots.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_parking_sessions_entry_time"), "parking_sessions", ["entry_time"], unique=False)
    op.create_index(op.f("ix_parking_sessions_id"), "parking_sessions", ["id"], unique=False)
    op.create_index(op.f("ix_parking_sessions_slot_id"), "parking_sessions", ["slot_id"], unique=False)
    op.create_index(op.f("ix_parking_sessions_status"), "parking_sessions", ["status"], unique=False)
    op.create_index(op.f("ix_parking_sessions_vehicle_id"), "parking_sessions", ["vehicle_id"], unique=False)
    op.create_index(
        "uq_active_slot_session",
        "parking_sessions",
        ["slot_id"],
        unique=True,
        postgresql_where=sa.text("status = 'ACTIVE'"),
        sqlite_where=sa.text("status = 'ACTIVE'"),
    )
    op.create_index(
        "uq_active_vehicle_session",
        "parking_sessions",
        ["vehicle_id"],
        unique=True,
        postgresql_where=sa.text("status = 'ACTIVE'"),
        sqlite_where=sa.text("status = 'ACTIVE'"),
    )

    op.create_table(
        "payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("session_id", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("payment_method", payment_method_enum, nullable=False),
        sa.Column("status", payment_status_enum, nullable=False),
        sa.Column("transaction_reference", sa.String(length=100), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("failure_reason", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("amount >= 0", name="ck_payments_amount_non_negative"),
        sa.ForeignKeyConstraint(["session_id"], ["parking_sessions.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("transaction_reference"),
    )
    op.create_index(op.f("ix_payments_id"), "payments", ["id"], unique=False)
    op.create_index(op.f("ix_payments_session_id"), "payments", ["session_id"], unique=False)
    op.create_index(op.f("ix_payments_status"), "payments", ["status"], unique=False)
    op.create_index(
        "uq_paid_session_payment",
        "payments",
        ["session_id"],
        unique=True,
        postgresql_where=sa.text("status = 'PAID'"),
        sqlite_where=sa.text("status = 'PAID'"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_paid_session_payment",
        table_name="payments",
        postgresql_where=sa.text("status = 'PAID'"),
        sqlite_where=sa.text("status = 'PAID'"),
    )
    op.drop_index(op.f("ix_payments_status"), table_name="payments")
    op.drop_index(op.f("ix_payments_session_id"), table_name="payments")
    op.drop_index(op.f("ix_payments_id"), table_name="payments")
    op.drop_table("payments")

    op.drop_index(
        "uq_active_vehicle_session",
        table_name="parking_sessions",
        postgresql_where=sa.text("status = 'ACTIVE'"),
        sqlite_where=sa.text("status = 'ACTIVE'"),
    )
    op.drop_index(
        "uq_active_slot_session",
        table_name="parking_sessions",
        postgresql_where=sa.text("status = 'ACTIVE'"),
        sqlite_where=sa.text("status = 'ACTIVE'"),
    )
    op.drop_index(op.f("ix_parking_sessions_vehicle_id"), table_name="parking_sessions")
    op.drop_index(op.f("ix_parking_sessions_status"), table_name="parking_sessions")
    op.drop_index(op.f("ix_parking_sessions_slot_id"), table_name="parking_sessions")
    op.drop_index(op.f("ix_parking_sessions_id"), table_name="parking_sessions")
    op.drop_index(op.f("ix_parking_sessions_entry_time"), table_name="parking_sessions")
    op.drop_table("parking_sessions")

    op.drop_index(op.f("ix_vehicles_vehicle_type"), table_name="vehicles")
    op.drop_index(op.f("ix_vehicles_registration_number"), table_name="vehicles")
    op.drop_index(op.f("ix_vehicles_id"), table_name="vehicles")
    op.drop_table("vehicles")

    op.drop_index(op.f("ix_parking_slots_vehicle_type"), table_name="parking_slots")
    op.drop_index("ix_parking_slots_type_status_active", table_name="parking_slots")
    op.drop_index(op.f("ix_parking_slots_status"), table_name="parking_slots")
    op.drop_index(op.f("ix_parking_slots_slot_number"), table_name="parking_slots")
    op.drop_index(op.f("ix_parking_slots_id"), table_name="parking_slots")
    op.drop_table("parking_slots")

    op.drop_index(op.f("ix_parking_rates_vehicle_type"), table_name="parking_rates")
    op.drop_index(op.f("ix_parking_rates_id"), table_name="parking_rates")
    op.drop_table("parking_rates")

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        for enum_name in [
            "payment_status_enum",
            "payment_method_enum",
            "session_status_enum",
            "slot_status_enum",
            "vehicle_type_enum",
        ]:
            postgresql.ENUM(name=enum_name).drop(bind, checkfirst=True)
