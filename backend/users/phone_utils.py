"""Philippine mobile number validation (09… / +63… / 63…)."""

from __future__ import annotations

import re

PH_MOBILE_ERROR = "Use a PH mobile starting with 09 or +63."
PH_MOBILE_LENGTH_ERROR = "Phone number is too long."


def _digits_only(value: str) -> str:
    return re.sub(r"\D", "", value or "")


def normalize_ph_mobile(value: str | None) -> str:
    """
    Normalize a PH mobile to ``09XXXXXXXXX``.

    Accepts ``09…``, ``+63…``, ``63…``, and spaces/dashes.
    Returns ``""`` for blank input. Raises ``ValueError`` when non-blank but invalid.
    """
    raw = (value or "").strip()
    if not raw:
        return ""

    digits = _digits_only(raw)
    # 12+ digits that are not a +63 number, or more than 12 digits, are a length error.
    if len(digits) > 12 or (len(digits) > 11 and not digits.startswith("63")):
        raise ValueError(PH_MOBILE_LENGTH_ERROR)
    # +639XXXXXXXXX / 639XXXXXXXXX → 09XXXXXXXXX
    if len(digits) == 12 and digits.startswith("63") and digits[2] == "9":
        return "0" + digits[2:]
    # 09XXXXXXXXX
    if len(digits) == 11 and digits.startswith("09"):
        return digits

    raise ValueError(PH_MOBILE_ERROR)


def validate_ph_mobile(value: str | None, *, required: bool = False) -> str:
    """Validate and normalize. Raises ``ValueError`` with a user-facing message."""
    try:
        normalized = normalize_ph_mobile(value)
    except ValueError:
        raise
    if required and not normalized:
        raise ValueError("Phone is required.")
    return normalized
