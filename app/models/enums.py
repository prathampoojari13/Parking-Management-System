"""Domain enumerations for parking entities."""

import enum


class VehicleType(str, enum.Enum):
    """Supported vehicle categories."""

    TWO_WHEELER = "TWO_WHEELER"
    FOUR_WHEELER = "FOUR_WHEELER"
    EV = "EV"
    HEAVY = "HEAVY"


class SlotStatus(str, enum.Enum):
    """Availability status of a parking slot."""

    AVAILABLE = "AVAILABLE"
    OCCUPIED = "OCCUPIED"
    MAINTENANCE = "MAINTENANCE"


class SessionStatus(str, enum.Enum):
    """Lifecycle status of a parking session."""

    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class PaymentStatus(str, enum.Enum):
    """Status of a payment record."""

    PENDING = "PENDING"
    PAID = "PAID"
    FAILED = "FAILED"
    REFUNDED = "REFUNDED"


class PaymentMethod(str, enum.Enum):
    """Supported payment methods."""

    CASH = "CASH"
    CARD = "CARD"
    UPI = "UPI"
    ONLINE = "ONLINE"
