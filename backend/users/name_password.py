from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

NAME_LETTERS_ERROR = "Use letters only. No numbers."
NAME_LENGTH_ERROR = "Use 50 characters or fewer."
NAME_MAX_LENGTH = 50
PASSWORD_SPACE_ERROR = "Password cannot contain spaces."
PASSWORD_UPPER_ERROR = "Include at least one capital letter."
PASSWORD_LOWER_ERROR = "Include at least one lowercase letter."
PASSWORD_NUMBER_ERROR = "Include at least one number."
PASSWORD_SYMBOL_ERROR = "Include at least one symbol."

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


class PasswordComplexityValidator:
    """Require a capital letter, a lowercase letter, a number, and a symbol."""

    def validate(self, password, user=None):
        missing = []
        if not any(ch.isupper() for ch in password):
            missing.append(PASSWORD_UPPER_ERROR)
        if not any(ch.islower() for ch in password):
            missing.append(PASSWORD_LOWER_ERROR)
        if not any(ch.isdigit() for ch in password):
            missing.append(PASSWORD_NUMBER_ERROR)
        if not any(not ch.isalnum() and not ch.isspace() for ch in password):
            missing.append(PASSWORD_SYMBOL_ERROR)
        if missing:
            raise DjangoValidationError(missing)

    def get_help_text(self):
        return (
            "Use at least one capital letter, one lowercase letter, "
            "one number, and one symbol."
        )


class PersonNameFieldsMixin:
    def validate_first_name(self, value):
        return validate_person_name(value)

    def validate_last_name(self, value):
        return validate_person_name(value)
