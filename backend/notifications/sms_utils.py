import logging
import re

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

SEMAPHORE_URL = "https://api.semaphore.co/api/v4/messages"
SMS_MAX_LENGTH = 160


def is_sms_configured():
    return bool(getattr(settings, "SEMAPHORE_API_KEY", "").strip())


def to_ph_number(phone):
    """Normalize PH mobiles to 639XXXXXXXXX. Returns '' if invalid."""
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("0") and len(digits) == 11:
        return "63" + digits[1:]
    if digits.startswith("63") and len(digits) == 12:
        return digits
    if len(digits) == 10 and digits.startswith("9"):
        return "63" + digits
    return ""


def _clip_sms(message):
    text = " ".join((message or "").split())
    if len(text) <= SMS_MAX_LENGTH:
        return text
    return text[: SMS_MAX_LENGTH - 1].rstrip() + "…"


def send_clinic_sms(phone, message):
    """Send one SMS via Semaphore. No-op when the API key is empty."""
    if not is_sms_configured():
        return False, "SMS not configured"
    number = to_ph_number(phone)
    if not number:
        return False, "Invalid phone"
    payload = {
        "apikey": settings.SEMAPHORE_API_KEY,
        "number": number,
        "message": _clip_sms(message),
        "sendername": getattr(settings, "SEMAPHORE_SENDER_NAME", "") or "SEMAPHORE",
    }
    try:
        response = requests.post(SEMAPHORE_URL, data=payload, timeout=15)
        response.raise_for_status()
        return True, ""
    except Exception as exc:  # noqa: BLE001 — SMS must not break booking
        logger.warning("Semaphore SMS failed for %s: %s", number, exc)
        return False, str(exc)
