from django.core.management.base import BaseCommand

from appointments.services import release_expired_unpaid_holds


class Command(BaseCommand):
    help = (
        "Cancel unpaid online holds after 4 clinic-open hours, and unpaid "
        "staff clinic bookings after the visit start if still unconfirmed."
    )

    def handle(self, *args, **options):
        expired = release_expired_unpaid_holds()
        self.stdout.write(
            self.style.SUCCESS(f"Expired {len(expired)} unpaid hold(s).")
        )
