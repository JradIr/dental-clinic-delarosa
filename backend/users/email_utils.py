import logging

import requests
from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"

# Legacy keys — no longer used for credential storage (env vars only).
SMTP_USER_KEY = "smtp_gmail_user"
SMTP_PASSWORD_KEY = "smtp_gmail_app_password"

SENSITIVE_SETTING_KEYS = frozenset({SMTP_USER_KEY, SMTP_PASSWORD_KEY})


def is_resend_ready():
    return bool(getattr(settings, "RESEND_API_KEY", ""))


def get_smtp_credentials():
    """SMTP username/password from environment variables only."""
    user = (settings.EMAIL_HOST_USER or "").strip()
    password = (settings.EMAIL_HOST_PASSWORD or "").strip()
    return user, password


# Verified Resend domain sender (barnabasdental.com). Display name is optional.
CLINIC_FROM_EMAIL = "Barnabas Dental Clinic <noreply@barnabasdental.com>"


def _on_verified_domain(address):
    return "barnabasdental.com" in (address or "").lower()


def get_from_email():
    """From-address for clinic mail.

    With Resend, always send from the verified barnabasdental.com domain.
    A Gmail DEFAULT_FROM_EMAIL or EMAIL_HOST_USER is rejected by Resend and
    surfaces as a 503 on forgot-password.
    """
    configured = (settings.DEFAULT_FROM_EMAIL or "").strip()
    if is_resend_ready():
        if not configured or configured.lower() == "noreply@barnabasdental.com":
            return CLINIC_FROM_EMAIL
        if _on_verified_domain(configured):
            return configured
        logger.warning(
            "DEFAULT_FROM_EMAIL %s is not on barnabasdental.com; using %s",
            configured,
            CLINIC_FROM_EMAIL,
        )
        return CLINIC_FROM_EMAIL
    if configured:
        return configured
    user, _ = get_smtp_credentials()
    return user


def is_console_email_backend():
    return settings.EMAIL_BACKEND.endswith("console.EmailBackend")


def is_local_email_backend():
    backend = settings.EMAIL_BACKEND or ""
    return backend.endswith(
        ("console.EmailBackend", "locmem.EmailBackend", "dummy.EmailBackend")
    )


def is_smtp_ready():
    if is_resend_ready():
        return False
    user, password = get_smtp_credentials()
    host = settings.EMAIL_HOST or "smtp.gmail.com"
    return bool(host and user and password)


def can_deliver_email():
    """True when Resend, Gmail SMTP, or a local/test backend can send mail."""
    local_ok = is_local_email_backend() and (
        settings.DEBUG or getattr(settings, "TESTING", False)
    )
    return is_resend_ready() or is_smtp_ready() or local_ok


def smtp_setup_hint():
    if is_resend_ready():
        return (
            "Resend is configured via RESEND_API_KEY. "
            "Set DEFAULT_FROM_EMAIL to Barnabas Dental Clinic <noreply@barnabasdental.com>."
        )
    base = (
        "Email is not configured. For production on Render, set RESEND_API_KEY and "
        "DEFAULT_FROM_EMAIL (recommended). For local Gmail SMTP, set EMAIL_HOST_USER, "
        "EMAIL_HOST_PASSWORD, EMAIL_HOST=smtp.gmail.com, and EMAIL_USE_TLS=True. "
        "Create an App Password at https://myaccount.google.com/apppasswords. "
        "Then run: python manage.py check_email your@gmail.com"
    )
    if settings.DEBUG:
        return (
            f"{base} "
            "For local dev without outbound email, set "
            "EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend — "
            "verification links will print in this terminal."
        )
    return base


def get_email_connection():
    user, password = get_smtp_credentials()
    return get_connection(
        backend="django.core.mail.backends.smtp.EmailBackend",
        host=settings.EMAIL_HOST or "smtp.gmail.com",
        port=settings.EMAIL_PORT,
        username=user,
        password=password,
        use_tls=settings.EMAIL_USE_TLS,
        use_ssl=settings.EMAIL_USE_SSL,
        timeout=settings.EMAIL_TIMEOUT,
    )


def send_via_resend(*, subject, text_body, html_body, recipient, from_email):
    """Send email through Resend HTTPS API. Returns (success, error_message)."""
    payload = {
        "from": from_email,
        "to": [recipient],
        "subject": subject,
        "text": text_body,
    }
    if html_body:
        payload["html"] = html_body

    try:
        response = requests.post(
            RESEND_API_URL,
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=getattr(settings, "RESEND_REQUEST_TIMEOUT", 15),
        )
    except requests.RequestException as exc:
        logger.exception("Resend request failed for %s", recipient)
        return False, str(exc)

    if response.status_code >= 400:
        logger.error("Resend API error for %s: %s", recipient, response.text)
        return False, response.text

    return True, None


def send_via_smtp_or_console(*, subject, text_body, html_body, recipient, from_email):
    """Send via Gmail SMTP or Django console backend (local dev)."""
    if is_smtp_ready():
        connection = get_email_connection()
    else:
        connection = get_connection()

    if html_body:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[recipient],
            connection=connection,
        )
        message.attach_alternative(html_body, "text/html")
        sent = message.send(fail_silently=False)
    else:
        from django.core.mail import EmailMessage

        message = EmailMessage(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[recipient],
            connection=connection,
        )
        sent = message.send(fail_silently=False)

    if sent < 1:
        logger.error("Clinic email not sent to %s", recipient)
        return False, "Email backend returned no sent messages."
    if not is_smtp_ready():
        logger.info(
            "Dev console email for %s — open the runserver terminal to copy the verification link.",
            recipient,
        )
    return True, None


def send_clinic_email(*, subject, text_body, html_body=None, recipient):
    """Send a clinic email. Prefers Resend HTTPS, then Gmail SMTP, then console in DEBUG."""
    if not can_deliver_email():
        return False, smtp_setup_hint()

    from_email = get_from_email()
    if not from_email:
        return False, "DEFAULT_FROM_EMAIL is not configured."

    try:
        if is_resend_ready():
            return send_via_resend(
                subject=subject,
                text_body=text_body,
                html_body=html_body,
                recipient=recipient,
                from_email=from_email,
            )
        return send_via_smtp_or_console(
            subject=subject,
            text_body=text_body,
            html_body=html_body,
            recipient=recipient,
            from_email=from_email,
        )
    except Exception as exc:
        logger.exception("Failed to send clinic email to %s", recipient)
        return False, str(exc)


def send_password_reset_email(*, subject, text_body, html_body, recipient):
    """Send a password reset confirmation email (plain text + HTML)."""
    return send_clinic_email(
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        recipient=recipient,
    )
