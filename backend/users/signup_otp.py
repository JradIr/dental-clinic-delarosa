import secrets
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.utils import timezone

from .email_templates import build_signup_otp_email
from .email_utils import can_deliver_email, send_clinic_email, smtp_setup_hint

OTP_TTL_SECONDS = 10 * 60
OTP_RESEND_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
OTP_DIGITS = 6


def generate_otp_code():
    return f"{secrets.randbelow(10**OTP_DIGITS):0{OTP_DIGITS}d}"


def signup_otp_blocks_login(user) -> bool:
    """True only for public self-signups still waiting on a confirmation code."""
    return bool(getattr(user, "signup_otp_hash", "")) and user.email_verified_at is None


def clear_signup_otp(user):
    user.signup_otp_hash = ""
    user.signup_otp_expires_at = None
    user.signup_otp_attempts = 0
    user.signup_otp_sent_at = None
    user.save(
        update_fields=[
            "signup_otp_hash",
            "signup_otp_expires_at",
            "signup_otp_attempts",
            "signup_otp_sent_at",
            "updated_at",
        ]
    )


def store_signup_otp(user, code=None):
    """Hash and store a new code. Returns the raw digits for emailing only."""
    raw = code or generate_otp_code()
    now = timezone.now()
    user.signup_otp_hash = make_password(raw)
    user.signup_otp_expires_at = now + timedelta(seconds=OTP_TTL_SECONDS)
    user.signup_otp_attempts = 0
    user.signup_otp_sent_at = now
    user.save(
        update_fields=[
            "signup_otp_hash",
            "signup_otp_expires_at",
            "signup_otp_attempts",
            "signup_otp_sent_at",
            "updated_at",
        ]
    )
    return raw


def send_signup_otp_email(user, code):
    subject, text_body, html_body = build_signup_otp_email(
        recipient_email=user.email,
        recipient_name=user.full_name or user.first_name,
        code=code,
    )
    return send_clinic_email(
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        recipient=user.email,
    )


def issue_and_email_signup_otp(user):
    """Create a new hashed code and email it. Previous code is replaced only after send succeeds."""
    if not can_deliver_email():
        return False, smtp_setup_hint()
    code = generate_otp_code()
    sent, error = send_signup_otp_email(user, code)
    if not sent:
        return False, error or "Unable to send the confirmation code."
    store_signup_otp(user, code)
    return True, None


def seconds_until_resend_allowed(user):
    sent_at = user.signup_otp_sent_at
    if not sent_at:
        return 0
    elapsed = (timezone.now() - sent_at).total_seconds()
    remaining = OTP_RESEND_SECONDS - elapsed
    return int(remaining) if remaining > 0 else 0


def confirm_signup_otp(user, code):
    """Return (ok, error_message)."""
    if user.email_verified_at:
        clear_signup_otp(user)
        return True, None
    if not user.signup_otp_hash:
        return False, "No confirmation code is pending for this email."
    if user.signup_otp_attempts >= OTP_MAX_ATTEMPTS:
        return False, "Too many incorrect codes. Request a new code."
    now = timezone.now()
    if not user.signup_otp_expires_at or now > user.signup_otp_expires_at:
        return False, "This code has expired. Request a new code."
    digits = "".join(ch for ch in str(code or "") if ch.isdigit())
    if len(digits) != OTP_DIGITS or not check_password(digits, user.signup_otp_hash):
        user.signup_otp_attempts = user.signup_otp_attempts + 1
        user.save(update_fields=["signup_otp_attempts", "updated_at"])
        if user.signup_otp_attempts >= OTP_MAX_ATTEMPTS:
            return False, "Too many incorrect codes. Request a new code."
        return False, "That code is incorrect. Please try again."

    user.email_verified_at = now
    user.signup_otp_hash = ""
    user.signup_otp_expires_at = None
    user.signup_otp_attempts = 0
    user.signup_otp_sent_at = None
    user.save(
        update_fields=[
            "email_verified_at",
            "signup_otp_hash",
            "signup_otp_expires_at",
            "signup_otp_attempts",
            "signup_otp_sent_at",
            "updated_at",
        ]
    )
    return True, None
