from rest_framework.exceptions import PermissionDenied

from .models import Role

MANAGED_STAFF_ROLE_SLUGS = {Role.DENTIST, Role.RECEPTIONIST}


ADMIN_FORGOT_PASSWORD_ERROR = (
    "Enter the administrator email. This page does not reset patient, dentist, or receptionist accounts."
)


def actor_is_admin(user):
    if user.is_superuser:
        return True
    return user.user_roles.filter(role__slug=Role.ADMIN).exists()


def user_may_use_patient_forgot_password(user):
    if actor_is_admin(user) or user.is_clinic_staff:
        return False
    return user.is_patient_user


def target_is_managed_staff(user):
    return user.user_roles.filter(role__slug__in=MANAGED_STAFF_ROLE_SLUGS).exists()


STAFF_ACCOUNT_MANAGEMENT_DENIED = (
    "Only an administrator can create, edit, or deactivate a staff account."
)


def assert_actor_can_manage_staff_accounts(actor):
    if not actor_is_admin(actor):
        raise PermissionDenied(STAFF_ACCOUNT_MANAGEMENT_DENIED)


def assert_actor_can_manage_target(actor, target):
    if actor.pk == target.pk:
        raise PermissionDenied("You cannot modify your own account this way.")
    assert_actor_can_manage_staff_accounts(actor)
