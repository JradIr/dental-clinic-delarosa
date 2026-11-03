from django.conf import settings
from django.db import transaction
from django.utils import timezone
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework import serializers, status
from rest_framework.exceptions import APIException

from .activity import account_uses_single_session, limit_staff_access_token
from .login_lockout import clear_login_failures, is_login_locked, raise_account_locked
from .models import PatientProfile, Role, User, UserRole
from .patient_account import get_patient_profile
from .signup_otp import clear_signup_otp
from .walk_in import is_walk_in_placeholder_email

STAFF_NOT_PATIENT = "This account is not a patient account. Please use the correct portal."
GOOGLE_FAILED = "Google sign-in failed. Please try again."
GOOGLE_EMAIL_UNVERIFIED = "Google did not verify this email address."
GOOGLE_NO_ACCOUNT = "No account found for this Google email. Create an account first."


class GoogleAuthError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = GOOGLE_FAILED
    default_code = "google_auth"

    def __init__(self, detail=GOOGLE_FAILED):
        super().__init__(detail=detail)


def verify_google_id_token(token: str) -> dict:
    client_id = (getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", None) or "").strip()
    if not client_id:
        raise GoogleAuthError("Google sign-in is not configured.")
    try:
        idinfo = id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            audience=client_id,
        )
    except Exception as exc:
        raise GoogleAuthError(GOOGLE_FAILED) from exc
    email = (idinfo.get("email") or "").strip()
    verified = idinfo.get("email_verified")
    if not email or verified not in (True, "true", "True"):
        raise GoogleAuthError(GOOGLE_EMAIL_UNVERIFIED)
    return idinfo


def build_auth_payload(user, request=None):
    from .serializers import CustomTokenObtainPairSerializer, UserSerializer

    refresh = CustomTokenObtainPairSerializer.get_token(user)
    if account_uses_single_session(user):
        access = limit_staff_access_token(refresh)
    else:
        access = str(refresh.access_token)
    return {
        "refresh": str(refresh),
        "access": access,
        "user": UserSerializer(user, context={"request": request}).data,
    }


def _prepare_existing_patient(user):
    now = timezone.now()
    update_fields = ["updated_at"]
    if not user.email_verified_at:
        user.email_verified_at = now
        update_fields.append("email_verified_at")
    user.save(update_fields=update_fields)
    clear_signup_otp(user)
    clear_login_failures(user)
    profile = get_patient_profile(user)
    if (
        profile
        and profile.is_walk_in_account
        and user.email
        and not is_walk_in_placeholder_email(user.email)
    ):
        profile.is_walk_in_account = False
        profile.save(update_fields=["is_walk_in_account", "updated_at"])
    if not UserRole.objects.filter(user=user, role__slug=Role.USER).exists():
        UserRole.objects.get_or_create(
            user=user, role=Role.objects.get(slug=Role.USER)
        )
    PatientProfile.objects.get_or_create(user=user)
    return user


def complete_google_login(token: str, request=None):
    idinfo = verify_google_id_token(token)
    email = idinfo["email"].strip()
    user = User.objects.filter(email__iexact=email).first()

    if user is None or user.deleted_at is not None or not user.is_active:
        raise GoogleAuthError(GOOGLE_NO_ACCOUNT)
    if account_uses_single_session(user):
        raise GoogleAuthError(STAFF_NOT_PATIENT)
    if is_login_locked(user):
        raise_account_locked(user)
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user.pk)
        user = _prepare_existing_patient(user)
    return build_auth_payload(user, request)


class GoogleLoginSerializer(serializers.Serializer):
    credential = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)
    id_token = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)

    def validate(self, attrs):
        token = (attrs.get("credential") or attrs.get("id_token") or "").strip()
        if not token:
            raise GoogleAuthError(GOOGLE_FAILED)
        attrs["token"] = token
        return attrs
