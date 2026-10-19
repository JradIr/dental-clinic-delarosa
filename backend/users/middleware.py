class StaffActivityMiddleware:
    """Remember the last API call for admin, dentist, and receptionist accounts."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        user = getattr(request, "user", None)
        from .activity import account_uses_single_session, touch_staff_activity

        if (
            user is not None
            and getattr(user, "is_authenticated", False)
            and account_uses_single_session(user)
        ):
            touch_staff_activity(user)
        return response
