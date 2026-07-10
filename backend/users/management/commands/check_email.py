from django.conf import settings
from django.core.management.base import BaseCommand

from users.email_utils import (
    can_deliver_email,
    get_from_email,
    get_smtp_credentials,
    is_resend_ready,
    is_smtp_ready,
    send_clinic_email,
    smtp_setup_hint,
)


class Command(BaseCommand):
    help = "Verify email configuration (Resend HTTPS or Gmail SMTP) for clinic emails"

    def add_arguments(self, parser):
        parser.add_argument(
            "recipient",
            nargs="?",
            help="Email to send a test message to",
        )

    def handle(self, *args, **options):
        user, password = get_smtp_credentials()
        self.stdout.write(f"EMAIL_BACKEND = {settings.EMAIL_BACKEND}")
        self.stdout.write(f"Resend configured = {is_resend_ready()}")
        self.stdout.write(f"SMTP ready = {is_smtp_ready()}")
        self.stdout.write(f"EMAIL_HOST = {settings.EMAIL_HOST or 'smtp.gmail.com'}")
        self.stdout.write(f"SMTP user = {user or '(empty)'}")
        self.stdout.write(f"SMTP password = {'(set)' if password else '(MISSING)'}")
        self.stdout.write(f"FROM = {get_from_email()}")

        if not can_deliver_email():
            self.stderr.write(self.style.ERROR("FAIL — email delivery is not configured."))
            self.stderr.write(self.style.WARNING(smtp_setup_hint()))
            return

        recipient = options["recipient"] or user
        if not recipient:
            self.stderr.write(self.style.ERROR("Provide a recipient email to test delivery."))
            return

        self.stdout.write(f"Sending test email to {recipient} ...")

        sent, error = send_clinic_email(
            subject="Barnabas Dental — email test",
            text_body="If you see this in Gmail, clinic emails are working.",
            recipient=recipient,
        )
        if sent:
            self.stdout.write(
                self.style.SUCCESS(f"PASS — sent to {recipient}. Check inbox and spam.")
            )
        else:
            self.stderr.write(self.style.ERROR(f"FAIL — {error}"))
            self.stderr.write(self.style.WARNING(smtp_setup_hint()))
