from rest_framework import serializers

NAME_LETTERS_ERROR = "Use letters only. No numbers."
NAME_LENGTH_ERROR = "Use 50 characters or fewer."
NAME_MAX_LENGTH = 50
PASSWORD_SPACE_ERROR = "Password cannot contain spaces."

# Letters (including ñ and accents) plus spaces, hyphens, apostrophes, and periods.
_NAME_EXTRA = frozenset(" -.'’‘")


def validate_person_name(value):
    """Trim ends only. Reject digits; do not strip them from the middle."""
    if value is None:
        return value
    trimmed = str(value).strip()
    if not trimmed:
        return trimmed
    if any(ch.isdigit() for ch in trimmed):
        raise serializers.ValidationError(NAME_LETTERS_ERROR)
    for ch in trimmed:
        if ch.isalpha() or ch in _NAME_EXTRA:
            continue
        raise serializers.ValidationError(NAME_LETTERS_ERROR)
    if len(trimmed) > NAME_MAX_LENGTH:
        raise serializers.ValidationError(NAME_LENGTH_ERROR)
    return trimmed


def validate_password_no_whitespace(value):
    """Reject any whitespace. Do not trim and then accept the password."""
    if value is None:
        return value
    if any(ch.isspace() for ch in str(value)):
        raise serializers.ValidationError(PASSWORD_SPACE_ERROR)
    return value


class PersonNameFieldsMixin:
    def validate_first_name(self, value):
        return validate_person_name(value)

    def validate_last_name(self, value):
        return validate_person_name(value)
