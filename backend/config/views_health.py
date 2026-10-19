import os

from django.conf import settings
from django.db import connection
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from billing.ocr_services import check_tesseract_available


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(_request):
    """Lightweight deploy probe — database connectivity and media backend hint."""
    db_ok = True
    db_error = ""
    try:
        connection.ensure_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception as exc:  # pragma: no cover - defensive
        db_ok = False
        db_error = str(exc)

    cloudinary_url = os.environ.get("CLOUDINARY_URL", "").strip()
    cloudinary_vars = all(
        os.environ.get(key, "").strip()
        for key in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET")
    )
    default_storage = (
        settings.STORAGES.get("default", {}).get("BACKEND", "")
        if hasattr(settings, "STORAGES")
        else getattr(settings, "DEFAULT_FILE_STORAGE", "")
    )
    using_cloudinary = (
        bool(cloudinary_url)
        or cloudinary_vars
        or "cloudinary" in (default_storage or "").lower()
    )

    sms_on = False
    if db_ok:
        try:
            from appointments.clinic_config import sms_enabled

            sms_on = bool(sms_enabled())
        except Exception:
            sms_on = False

    overall = "ok" if db_ok else "degraded"
    ocr_status = check_tesseract_available()
    payload = {
        "status": overall,
        "database": "ok" if db_ok else "error",
        "media_storage": "cloudinary" if using_cloudinary else "local",
        "ocr": ocr_status,
        "sms": "configured" if getattr(settings, "UNISMS_SECRET_KEY", "").strip() else "off",
        "sms_sender_id": (getattr(settings, "UNISMS_SENDER_ID", "") or "Unisoft").strip(),
        "sms_enabled": sms_on,
        "debug": settings.DEBUG,
    }
    if db_error and not settings.DEBUG:
        payload["database_error"] = "unavailable"
    elif db_error:
        payload["database_error"] = db_error

    return Response(
        payload,
        status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
    )
