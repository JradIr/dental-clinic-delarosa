from rest_framework_simplejwt.authentication import JWTAuthentication

from .context import set_audit_actor


class AuditJWTAuthentication(JWTAuthentication):
    """JWT auth that remembers the signed-in user for audit signals."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is not None:
            user, _token = result
            set_audit_actor(user)
            from users.activity import account_uses_single_session, touch_staff_activity

            if account_uses_single_session(user):
                touch_staff_activity(user)
        return result
