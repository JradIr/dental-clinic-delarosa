from django.core.management.base import BaseCommand

from appointments.services import release_expired_unpaid_holds


class Command(BaseCommand):
    help = (
        "Cancel unpaid pending and pencil holds when the 4-hour window "
        "or the appointment time has passed."
    )

    def handle(self, *args, **options):
        expired = release_expired_unpaid_holds()
        self.stdout.write(
            self.style.SUCCESS(f"Expired {len(expired)} unpaid hold(s).")
        )
