import logging
import re

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

PHILSMS_URL = "https://app.philsms.com/api/v3/sms/send"
SMS_MAX_LENGTH = 160


def is_sms_configured():
    return bool(getattr(settings, "PHILSMS_API_TOKEN", "").strip())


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
    """Send one SMS via PhilSMS. No-op when the API token is empty."""
    if not is_sms_configured():
        return False, "SMS not configured"
    number = to_ph_number(phone)
    if not number:
        return False, "Invalid phone"

    sender_id = (getattr(settings, "PHILSMS_SENDER_ID", "") or "PhilSMS").strip()[:11]
    headers = {
        "Authorization": f"Bearer {settings.PHILSMS_API_TOKEN}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    payload = {
        "recipient": number,
        "sender_id": sender_id,
        "type": "plain",
        "message": _clip_sms(message),
    }
    try:
        response = requests.post(PHILSMS_URL, json=payload, headers=headers, timeout=15)
        try:
            body = response.json()
        except ValueError:
            body = {}
        if response.ok and str(body.get("status", "")).lower() == "success":
            return True, ""
        detail = body.get("message") or body.get("error") or response.text[:300]
        logger.warning("PhilSMS rejected SMS for %s: %s", number, detail)
        return False, str(detail)
    except Exception as exc:  # noqa: BLE001 — SMS must not break booking
        logger.warning("PhilSMS SMS failed for %s: %s", number, exc)
        return False, str(exc)
