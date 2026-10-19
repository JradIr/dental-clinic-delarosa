import logging
import re

import requests
from django.conf import settings
from requests.auth import HTTPBasicAuth

from users.phone_utils import normalize_ph_mobile

logger = logging.getLogger(__name__)

UNISMS_URL = "https://unismsapi.com/api/sms"
SMS_MAX_LENGTH = 160


def is_sms_configured():
    return bool(getattr(settings, "UNISMS_SECRET_KEY", "").strip())


def to_ph_number(phone):
    """Turn a stored PH mobile (09…, +63…, or 63…) into 639XXXXXXXXX.

    Returns ``""`` for blank, landline, or too-short numbers. Does not raise.
    """
    try:
        local = normalize_ph_mobile(phone)
    except ValueError:
        return ""
    if len(local) != 11 or not local.startswith("09"):
        return ""
    return "63" + local[1:]


def unisms_recipient(phone):
    """UniSMS accepts 09… or +639…. This sends +639… from the validated number."""
    international = to_ph_number(phone)
    if not international:
        return ""
    return f"+{international}"


def _clip_sms(message):
    text = " ".join((message or "").split())
    text = re.sub(r"https?://\S+|www\.\S+", "", text, flags=re.IGNORECASE)
    text = " ".join(text.split())
    if len(text) <= SMS_MAX_LENGTH:
        return text
    return text[: SMS_MAX_LENGTH - 1].rstrip() + "…"


def _reference_id(body):
    message = body.get("message") if isinstance(body, dict) else None
    if not isinstance(message, dict):
        return ""
    return str(message.get("reference_id") or "")


def send_clinic_sms(phone, message):
    """Send one SMS via UniSMS. No-op when the clinic toggle is off or the key is empty."""
    from appointments.clinic_config import sms_enabled

    if not sms_enabled():
        return False, "SMS disabled"
    if not is_sms_configured():
        return False, "SMS not configured"
    recipient = unisms_recipient(phone)
    if not recipient:
        return False, "Invalid phone"

    sender_id = (getattr(settings, "UNISMS_SENDER_ID", "") or "Unisoft").strip()
    payload = {
        "recipient": recipient,
        "content": _clip_sms(message),
        "sender_id": sender_id,
    }
    try:
        response = requests.post(
            UNISMS_URL,
            json=payload,
            auth=HTTPBasicAuth(settings.UNISMS_SECRET_KEY, ""),
            timeout=15,
        )
        try:
            body = response.json()
        except ValueError:
            body = {}
        reference = _reference_id(body)
        if response.status_code == 201 and reference.startswith("msg_"):
            return True, ""
        detail = ""
        if isinstance(body, dict):
            if isinstance(body.get("message"), str):
                detail = body["message"]
            detail = detail or body.get("error") or body.get("detail") or ""
        if not detail:
            detail = (getattr(response, "text", "") or "")[:300] or f"HTTP {response.status_code}"
        logger.warning("UniSMS rejected SMS for %s: %s", recipient, detail)
        return False, str(detail)
    except Exception as exc:  # noqa: BLE001 — SMS must not break booking
        logger.warning("UniSMS SMS failed for %s: %s", recipient, exc)
        return False, str(exc)
