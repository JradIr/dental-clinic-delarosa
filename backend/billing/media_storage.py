"""Helpers for Cloudinary / Django file storage uploads."""

import logging

from rest_framework import status

logger = logging.getLogger(__name__)


def safe_delete_file_field(file_field):
    """Delete a stored file without failing the request if destroy/HEAD errors."""
    if not file_field:
        return
    try:
        file_field.delete(save=False)
    except Exception as exc:
        logger.warning(
            "Could not delete previous media file (%s): %s",
            getattr(file_field, "name", ""),
            exc,
            exc_info=True,
        )


def storage_field_error_response(field_name, exc):
    """Turn storage/Cloudinary failures into a client-safe API error."""
    message = str(exc).strip() or exc.__class__.__name__
    lowered = message.lower()
    misconfigured = any(
        token in lowered
        for token in (
            "cloud_name",
            "invalid signature",
            "unauthorized",
            "authentication",
            "401",
            "403",
        )
    )
    if misconfigured:
        detail = f"Media storage is misconfigured: {message}"
        code = status.HTTP_502_BAD_GATEWAY
    else:
        detail = f"Could not store the file: {message}"
        code = status.HTTP_400_BAD_REQUEST
    return {field_name: [detail]}, code
