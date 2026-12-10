"""Shared schema utilities and validators."""

import re


def normalize_registration_number(value: str) -> str:
    """Normalize vehicle registration numbers consistently.

    Strips whitespace and hyphens, converts to uppercase, and ensures
    the resulting identifier is alphanumeric with length between 3 and 32.
    """
    cleaned = re.sub(r"[\s\-]+", "", value.strip().upper())
    if not cleaned or not re.fullmatch(r"[A-Z0-9]{3,32}", cleaned):
        raise ValueError(
            "Registration number must contain 3 to 32 alphanumeric characters."
        )
    return cleaned


def normalize_slot_number(value: str) -> str:
    """Normalize slot numbers by trimming and uppercasing."""
    cleaned = value.strip().upper()
    if not cleaned or len(cleaned) > 32:
        raise ValueError("Slot number must be between 1 and 32 characters.")
    return cleaned
