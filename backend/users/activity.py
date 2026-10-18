from datetime import timedelta

from django.utils import timezone

from .utils import blacklist_user_tokens, user_has_active_session

STAFF_IDLE_AFTER = timedelta(minutes=15)
_ACTIVITY_WRITE_GAP = timedelta(seconds=60)


def staff_session_is_in_use(user):
    """True when this staff account was used within the idle window and still has a token."""
    if not user_has_active_session(user):
        return False
    last = user.last_active_at
    if last is None:
        return False
    return timezone.now() - last < STAFF_IDLE_AFTER


def release_idle_staff_session(user):
    """Drop an idle staff session so a new sign-in can take the account."""
    if user_has_active_session(user):
        blacklist_user_tokens(user)


def touch_staff_activity(user):
    now = timezone.now()
    last = user.last_active_at
    if last is not None and now - last < _ACTIVITY_WRITE_GAP:
        return
    type(user).objects.filter(pk=user.pk).update(last_active_at=now)
    user.last_active_at = now
