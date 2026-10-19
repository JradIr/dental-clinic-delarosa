from datetime import timedelta

from django.utils import timezone

from .utils import blacklist_user_tokens, user_has_active_session

# An open tab heartbeats about every 4 minutes. If that ping stops (tab closed
# and the logout beacon was missed), a new login may take the account after this.
STAFF_IDLE_AFTER = timedelta(minutes=15)
STAFF_ACCESS_LIFETIME = timedelta(minutes=30)
_ACTIVITY_WRITE_GAP = timedelta(seconds=60)


def account_uses_single_session(user) -> bool:
    """Admin, dentist, receptionist, and Django superusers get one live session."""
    if user is None:
        return False
    return bool(
        getattr(user, "is_superuser", False) or getattr(user, "is_clinic_staff", False)
    )


def staff_session_is_in_use(user):
    """True when this account still has a live refresh token and is not idle."""
    if not user_has_active_session(user):
        return False
    last = user.last_active_at
    # No touch timestamp must not lock the account until the refresh token expires.
    if last is None:
        return False
    return timezone.now() - last < STAFF_IDLE_AFTER


def release_idle_staff_session(user):
    """Drop an idle staff session so a new sign-in can take the account."""
    if user_has_active_session(user):
        blacklist_user_tokens(user)


def limit_staff_access_token(refresh):
    """Staff access tokens are renewed by the tab heartbeat. Patients keep the default lifetime."""
    access = refresh.access_token
    access.set_exp(lifetime=STAFF_ACCESS_LIFETIME)
    return str(access)


def touch_staff_activity(user):
    if not account_uses_single_session(user):
        return
    now = timezone.now()
    last = user.last_active_at
    if last is not None and now - last < _ACTIVITY_WRITE_GAP:
        return
    type(user).objects.filter(pk=user.pk).update(last_active_at=now)
    user.last_active_at = now
