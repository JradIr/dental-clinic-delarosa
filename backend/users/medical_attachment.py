import os

from django.core.exceptions import ValidationError

ALLOWED_MEDICAL_CONTENT_TYPES = frozenset(
    {
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
    }
)
ALLOWED_MEDICAL_EXTENSIONS = frozenset({".jpg", ".jpeg", ".png", ".webp", ".pdf"})
MAX_MEDICAL_BYTES = 5 * 1024 * 1024


def validate_medical_attachment_file(uploaded_file) -> None:
    if not uploaded_file:
        raise ValidationError("No file was submitted.")

    size = getattr(uploaded_file, "size", None)
    if size is None:
        content = uploaded_file.read()
        size = len(content)
        if hasattr(uploaded_file, "seek"):
            uploaded_file.seek(0)
    if size > MAX_MEDICAL_BYTES:
        raise ValidationError("File must be 5 MB or smaller.")

    content_type = getattr(uploaded_file, "content_type", "") or ""
    if content_type not in ALLOWED_MEDICAL_CONTENT_TYPES:
        raise ValidationError("Only JPG, PNG, WebP images and PDF files are allowed.")

    name = getattr(uploaded_file, "name", "") or ""
    ext = os.path.splitext(name)[1].lower()
    if ext not in ALLOWED_MEDICAL_EXTENSIONS:
        raise ValidationError("Only JPG, PNG, WebP images and PDF files are allowed.")
