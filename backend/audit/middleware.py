from .context import clear_audit_actor


class AuditActorMiddleware:
    """Clear the audit user at the edges of each request."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        clear_audit_actor()
        try:
            return self.get_response(request)
        finally:
            clear_audit_actor()
