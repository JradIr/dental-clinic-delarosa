"""Extract GCash reference / amount from payment-proof screenshots via Tesseract."""

from __future__ import annotations

import logging
import os
import re
import shutil
from decimal import Decimal, InvalidOperation
from io import BytesIO

from django.core.exceptions import ValidationError
from PIL import Image, ImageOps

from .payment_proof import validate_payment_proof_file
from .payment_services import normalize_gcash_reference

logger = logging.getLogger(__name__)

_WINDOWS_TESSERACT_PATHS = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
)

# Common GCash / e-wallet labels near the reference field.
# GCash prints refs with spaces, e.g. "0038 084 460119".
_REF_LABEL_RE = re.compile(
    r"(?:ref(?:erence)?(?:\s*(?:no\.?|number|#))?|trans(?:action)?(?:\s*(?:no\.?|id|#))?)"
    r"\s*[:.\-]?\s*((?:[A-Z0-9][ \t]*){8,20})",
    re.IGNORECASE,
)

# 4-3-6 (or similar) grouped digits used on GCash receipts.
_GCASH_GROUPED_REF_RE = re.compile(r"\b(\d{4}\s+\d{3}\s+\d{5,8})\b")

# Standalone long numeric / alphanumeric tokens (typical GCash refs are 9–16+ chars).
_REF_CANDIDATE_RE = re.compile(r"\b([0-9]{9,16}|[A-Z0-9]{10,20})\b", re.IGNORECASE)

_AMOUNT_LABEL_RE = re.compile(
    r"(?:amount|total|paid|you\s+sent|sent)\s*[:.\-]?\s*"
    r"(?:php|₱)?\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)",
    re.IGNORECASE,
)

_PESO_AMOUNT_RE = re.compile(
    r"(?:₱|php)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)",
    re.IGNORECASE,
)

# Noise that looks like refs but usually isn't.
_REF_BLOCKLIST = frozenset(
    {
        "09171234567",
        "09000000000",
    }
)


class OcrUnavailableError(RuntimeError):
    """Raised when Tesseract is not installed or cannot run."""


def _configure_tesseract(pytesseract) -> None:
    """Point pytesseract at the Tesseract binary (PATH is often missing on Windows)."""
    env_cmd = (os.environ.get("TESSERACT_CMD") or "").strip()
    candidates = []
    if env_cmd:
        candidates.append(env_cmd)
    candidates.extend(_WINDOWS_TESSERACT_PATHS)
    path_cmd = shutil.which("tesseract")
    if path_cmd:
        candidates.append(path_cmd)

    for cmd in candidates:
        if cmd and os.path.isfile(cmd):
            pytesseract.pytesseract.tesseract_cmd = cmd
            return


def _open_image(uploaded_file) -> Image.Image:
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    raw = uploaded_file.read()
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(0)
    image = Image.open(BytesIO(raw))
    image = ImageOps.exif_transpose(image)
    if image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
    return image


def _preprocess_for_ocr(image: Image.Image) -> Image.Image:
    """Light contrast boost; keep it simple for phone screenshots."""
    gray = ImageOps.grayscale(image)
    # Upscale small screenshots so digit recognition improves.
    width, height = gray.size
    if max(width, height) < 1200:
        scale = 1200 / max(width, height)
        gray = gray.resize(
            (int(width * scale), int(height * scale)),
            Image.Resampling.LANCZOS,
        )
    return ImageOps.autocontrast(gray)


def extract_text_from_image(uploaded_file) -> str:
    """Run Tesseract OCR and return raw text. Raises OcrUnavailableError if missing."""
    try:
        import pytesseract
        from pytesseract import TesseractNotFoundError
    except ImportError as exc:
        raise OcrUnavailableError(
            "OCR is not available on this server (pytesseract is not installed)."
        ) from exc

    image = _preprocess_for_ocr(_open_image(uploaded_file))
    _configure_tesseract(pytesseract)
    try:
        text = pytesseract.image_to_string(image, config="--psm 6")
    except TesseractNotFoundError as exc:
        raise OcrUnavailableError(
            "Tesseract OCR is not installed on this server. "
            "Install the Tesseract binary, or enter the reference number manually."
        ) from exc
    except Exception as exc:  # noqa: BLE001 — surface OCR failures cleanly to the API
        logger.exception("Tesseract OCR failed")
        raise OcrUnavailableError(
            "Could not read text from this image. Please enter details manually."
        ) from exc

    return (text or "").strip()


def _parse_amount_token(token: str) -> Decimal | None:
    cleaned = (token or "").replace(",", "").strip()
    if not cleaned:
        return None
    try:
        value = Decimal(cleaned)
    except InvalidOperation:
        return None
    if value <= 0 or value > Decimal("9999999.99"):
        return None
    return value.quantize(Decimal("0.01"))


def _is_plausible_reference(token: str) -> bool:
    ref = normalize_gcash_reference(token)
    if len(ref) < 8 or len(ref) > 32:
        return False
    if ref in {b.upper() for b in _REF_BLOCKLIST}:
        return False
    if not any(ch.isdigit() for ch in ref):
        return False
    if re.fullmatch(r"09\d{9}", ref):
        return False
    return True


def parse_gcash_receipt(text: str) -> dict:
    """
    Parse OCR text for GCash-like reference number and amount.

    Returns:
        {
          "reference_number": str | None,
          "amount": str | None,  # decimal string
          "confidence": "high" | "medium" | "low" | "none",
          "raw_text": str,
        }
    """
    raw = text or ""
    normalized = re.sub(r"[ \t]+", " ", raw)
    # Keep newlines for label proximity; also scan a flattened copy.
    flat = re.sub(r"\s+", " ", normalized)

    reference = None
    amount = None

    grouped = _GCASH_GROUPED_REF_RE.search(normalized) or _GCASH_GROUPED_REF_RE.search(flat)
    if grouped:
        candidate = normalize_gcash_reference(grouped.group(1))
        if _is_plausible_reference(candidate):
            reference = candidate

    if not reference:
        label_match = _REF_LABEL_RE.search(normalized) or _REF_LABEL_RE.search(flat)
        if label_match:
            candidate = normalize_gcash_reference(label_match.group(1))
            if _is_plausible_reference(candidate):
                reference = candidate

    if not reference:
        candidates = []
        for match in _REF_CANDIDATE_RE.finditer(flat.upper()):
            token = normalize_gcash_reference(match.group(1))
            if _is_plausible_reference(token):
                candidates.append(token)
        for token in re.findall(r"\d{9,16}", normalize_gcash_reference(flat)):
            if _is_plausible_reference(token):
                candidates.append(token)
        candidates.sort(key=lambda t: (sum(c.isdigit() for c in t), len(t)), reverse=True)
        if candidates:
            reference = candidates[0]

    amount_match = _AMOUNT_LABEL_RE.search(flat) or _PESO_AMOUNT_RE.search(flat)
    if amount_match:
        amount = _parse_amount_token(amount_match.group(1))

    if reference and amount is not None:
        confidence = "high"
    elif reference or amount is not None:
        confidence = "medium"
    elif raw.strip():
        confidence = "low"
    else:
        confidence = "none"

    return {
        "reference_number": reference,
        "amount": str(amount) if amount is not None else None,
        "confidence": confidence,
        "raw_text": raw[:4000],
    }


def ocr_payment_proof(uploaded_file) -> dict:
    """Validate image, OCR it, and parse GCash fields."""
    validate_payment_proof_file(uploaded_file)
    text = extract_text_from_image(uploaded_file)
    parsed = parse_gcash_receipt(text)
    parsed["success"] = bool(parsed["reference_number"] or parsed["amount"])
    return parsed


def check_tesseract_available() -> dict:
    """Probe whether Tesseract OCR is installed (for health checks)."""
    try:
        import pytesseract
        from pytesseract import TesseractNotFoundError
    except ImportError:
        return {
            "available": False,
            "detail": "pytesseract is not installed.",
        }

    _configure_tesseract(pytesseract)
    try:
        version = pytesseract.get_tesseract_version()
        return {"available": True, "version": str(version)}
    except TesseractNotFoundError:
        return {
            "available": False,
            "detail": (
                "Tesseract binary not found. Install Tesseract or set TESSERACT_CMD."
            ),
        }
    except Exception as exc:  # noqa: BLE001 — health probe should not crash
        return {"available": False, "detail": str(exc)}
