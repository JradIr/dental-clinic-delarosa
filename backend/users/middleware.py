class StaffActivityMiddleware:
    """Remember the last API call for admin, dentist, and receptionist accounts."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        user = getattr(request, "user", None)
        if (
            user is not None
            and getattr(user, "is_authenticated", False)
            and getattr(user, "is_clinic_staff", False)
        ):
            from .activity import touch_staff_activity

            touch_staff_activity(user)
        return response
