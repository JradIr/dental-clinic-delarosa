from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from audit.models import AuditLog
from audit.services import client_ip, log_audit

from .activity import account_uses_single_session

FAILURE_WINDOW = timedelta(minutes=15)
LOCK_DURATION = timedelta(minutes=15)
PATIENT_FAILURE_LIMIT = 5
STAFF_FAILURE_LIMIT = 3

LOCK_DETAIL = "Too many attempts. Try again in 15 minutes."
PATIENT_UNKNOWN = "No account found with that email."
PATIENT_WRONG_PASSWORD = "That password is incorrect."
STAFF_GENERIC = "Invalid credentials or account temporarily unavailable."


class AccountLocked(APIException):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    default_detail = LOCK_DETAIL
    default_code = "account_locked"

    def __init__(self, retry_after):
        seconds = max(1, int(retry_after))
        self.retry_after = seconds
        super().__init__(detail=LOCK_DETAIL)


def is_patient_portal(attrs) -> bool:
    return str((attrs or {}).get("portal") or "").strip().lower() == "patient"


def failure_limit_for(user) -> int:
    if account_uses_single_session(user):
        return STAFF_FAILURE_LIMIT
    return PATIENT_FAILURE_LIMIT


def is_login_locked(user, now=None) -> bool:
    until = getattr(user, "locked_until", None)
    if until is None:
        return False
    return until > (now or timezone.now())


def seconds_until_unlock(locked_until, now=None) -> int:
    remaining = (locked_until - (now or timezone.now())).total_seconds()
    return max(1, int(remaining))


def raise_account_locked(user):
    raise AccountLocked(retry_after=seconds_until_unlock(user.locked_until))


def clear_login_failures(user):
    user.failed_login_count = 0
    user.last_failed_login_at = None
    user.locked_until = None
    user.save(
        update_fields=[
            "failed_login_count",
            "last_failed_login_at",
            "locked_until",
            "updated_at",
        ]
    )


def record_failed_login(user):
    """Increment the failure count under a row lock. Returns the updated user."""
    with transaction.atomic():
        locked_user = type(user).objects.select_for_update().get(pk=user.pk)
        now = timezone.now()
        last = locked_user.last_failed_login_at
        if last is None or (now - last) > FAILURE_WINDOW:
            count = 1
        else:
            count = locked_user.failed_login_count + 1
        locked_user.failed_login_count = count
        locked_user.last_failed_login_at = now
        fields = ["failed_login_count", "last_failed_login_at", "updated_at"]
        if count >= failure_limit_for(locked_user):
            locked_user.locked_until = now + LOCK_DURATION
            fields.append("locked_until")
        locked_user.save(update_fields=fields)
        return locked_user


def audit_login_event(request, user, summary):
    log_audit(
        actor=user if user is not None and getattr(user, "pk", None) else None,
        action=AuditLog.Action.LOGIN,
        module="users",
        resource_type="user",
        resource_id=getattr(user, "pk", "") or "",
        summary=summary[:255],
        ip_address=client_ip(request),
    )
