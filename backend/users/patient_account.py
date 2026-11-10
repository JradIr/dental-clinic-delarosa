from .models import PatientProfile
from .phone_utils import normalize_ph_mobile
from .walk_in import is_walk_in_placeholder_email

BOOKING_PROFILE_FIELD_LABELS = {
    "first_name": "first name",
    "last_name": "last name",
    "phone": "phone number",
    "date_of_birth": "date of birth",
}


def get_patient_profile(user):
    try:
        return PatientProfile.objects.get(user_id=user.pk)
    except PatientProfile.DoesNotExist:
        return None


def patient_must_verify_email(user) -> bool:
    """True when an online patient still has an unverified email (optional confirm/resend).

    Email verification is not a booking gate; walk-in accounts are exempt.
    """
    if not user.is_patient_user:
        return False
    profile = get_patient_profile(user)
    if profile and profile.is_walk_in_account:
        return False
    if is_walk_in_placeholder_email(user.email):
        return False
    return user.email_verified_at is None


def _has_valid_booking_phone(user) -> bool:
    raw = (getattr(user, "phone", None) or "").strip()
    if not raw:
        return False
    try:
        return bool(normalize_ph_mobile(raw))
    except ValueError:
        return False


def get_missing_booking_profile_fields(user) -> list[str]:
    """Fields required before an online patient can self-book."""
    missing = []
    if not (getattr(user, "first_name", None) or "").strip():
        missing.append("first_name")
    if not (getattr(user, "last_name", None) or "").strip():
        missing.append("last_name")
    if not _has_valid_booking_phone(user):
        missing.append("phone")
    profile = get_patient_profile(user)
    if not (profile and profile.date_of_birth):
        missing.append("date_of_birth")
    return missing


def format_missing_booking_profile_fields(user) -> str:
    labels = [
        BOOKING_PROFILE_FIELD_LABELS.get(field, field)
        for field in get_missing_booking_profile_fields(user)
    ]
    if not labels:
        return ""
    if len(labels) == 1:
        return labels[0]
    if len(labels) == 2:
        return f"{labels[0]} and {labels[1]}"
    return f"{', '.join(labels[:-1])}, and {labels[-1]}"


def patient_booking_profile_incomplete_message(user) -> str | None:
    """Return an error message when online booking profile is incomplete, else None."""
    missing = format_missing_booking_profile_fields(user)
    if not missing:
        return None
    return (
        f"Please complete your profile before booking appointments. Add your {missing}."
    )
