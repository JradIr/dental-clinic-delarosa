from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .email_templates import build_password_reset_email
from .email_utils import send_password_reset_email


def send_patient_password_invite(user):
    """Email a set-password link through the clinic Resend/SMTP path."""
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173")
    reset_link = f"{frontend_url}/reset-password?uid={uid}&token={token}"
    subject, text_body, html_body = build_password_reset_email(
        recipient_email=user.email,
        recipient_name=user.full_name or user.get_full_name() or user.first_name,
        reset_link=reset_link,
        account_invite=True,
    )
    return send_password_reset_email(
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        recipient=user.email,
    )
