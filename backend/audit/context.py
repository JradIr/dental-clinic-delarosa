import contextvars

_audit_actor = contextvars.ContextVar("audit_actor", default=None)


def set_audit_actor(user):
    _audit_actor.set(user)


def get_audit_actor():
    user = _audit_actor.get()
    if user is None or not getattr(user, "is_authenticated", False):
        return None
    return user


def clear_audit_actor():
    _audit_actor.set(None)
