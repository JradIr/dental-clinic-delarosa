from django.core.management.base import BaseCommand
from django.db.models import Q

from users.models import Role, User
from users.utils import blacklist_user_tokens

STAFF_ROLE_SLUGS = (Role.ADMIN, Role.DENTIST, Role.RECEPTIONIST)


class Command(BaseCommand):
    help = (
        "Clear leftover staff single-session locks after a crash: blacklist "
        "refresh tokens and set last_active_at to null for admin, dentist, "
        "receptionist, and superuser accounts. Patient accounts are not changed."
    )

    def handle(self, *args, **options):
        staff = User.objects.filter(
            Q(is_superuser=True) | Q(user_roles__role__slug__in=STAFF_ROLE_SLUGS)
        ).distinct()
        released = 0
        for user in staff.iterator():
            blacklist_user_tokens(user)
            user.last_active_at = None
            user.save(update_fields=["last_active_at", "updated_at"])
            released += 1
        self.stdout.write(f"Released {released} staff account(s).")
