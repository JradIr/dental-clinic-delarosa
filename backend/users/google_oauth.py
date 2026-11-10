import json
import urllib.error
import urllib.request

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import APIException

from .activity import account_uses_single_session, limit_staff_access_token
from .login_lockout import clear_login_failures, is_login_locked, raise_account_locked
from .models import PatientProfile, Role, User, UserRole
from .name_password import validate_person_name
from .patient_account import get_patient_profile
from .signup_otp import clear_signup_otp
from .walk_in import is_walk_in_placeholder_email

STAFF_NOT_PATIENT = "This account is not a patient account. Please use the correct portal."
GOOGLE_FAILED = "Google sign-in failed. Please try again."
GOOGLE_EMAIL_UNVERIFIED = "Google did not verify this email address."
GOOGLE_ACCOUNT_UNAVAILABLE = "This account cannot sign in with Google."
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"


class GoogleAuthError(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = GOOGLE_FAILED
    default_code = "google_auth"

    def __init__(self, detail=GOOGLE_FAILED):
        super().__init__(detail=detail)


def _request_google_userinfo(access_token: str) -> dict:
    request = urllib.request.Request(
        GOOGLE_USERINFO_URL,
        headers={
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/json",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            payload = response.read().decode("utf-8")
            return json.loads(payload)
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError, OSError) as exc:
        raise GoogleAuthError(GOOGLE_FAILED) from exc


def fetch_google_userinfo(access_token: str) -> dict:
    token = (access_token or "").strip()
    if not token:
        raise GoogleAuthError(GOOGLE_FAILED)
    idinfo = _request_google_userinfo(token)
    if not isinstance(idinfo, dict):
        raise GoogleAuthError(GOOGLE_FAILED)
    email = (idinfo.get("email") or "").strip()
    verified = idinfo.get("email_verified", idinfo.get("verified_email"))
    if not email or verified not in (True, "true", "True"):
        raise GoogleAuthError(GOOGLE_EMAIL_UNVERIFIED)
    return idinfo


def _google_person_name(value) -> str:
    raw = (value or "").strip()
    if not raw:
        return ""
    try:
        return validate_person_name(raw) or ""
    except serializers.ValidationError:
        return ""


def names_from_google(idinfo) -> tuple[str, str]:
    first = _google_person_name(idinfo.get("given_name"))
    last = _google_person_name(idinfo.get("family_name"))
    if first or last:
        return first, last
    full = (idinfo.get("name") or "").strip()
    if not full:
        return "", ""
    parts = full.split(None, 1)
    first = _google_person_name(parts[0])
    last = _google_person_name(parts[1]) if len(parts) > 1 else ""
    return first, last


def _create_google_patient(idinfo):
    email = User.objects.normalize_email(idinfo["email"].strip())
    first, last = names_from_google(idinfo)
    user = User(
        email=email,
        username=email,
        first_name=first,
        last_name=last,
        is_active=True,
        is_staff=False,
        email_verified_at=timezone.now(),
    )
    user.set_unusable_password()
    user.save()
    UserRole.objects.get_or_create(user=user, role=Role.objects.get(slug=Role.USER))
    PatientProfile.objects.get_or_create(user=user)
    clear_signup_otp(user)
    return user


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


def _prepare_existing_patient(user, idinfo=None):
    now = timezone.now()
    update_fields = ["updated_at"]
    if not user.email_verified_at:
        user.email_verified_at = now
        update_fields.append("email_verified_at")
    if idinfo:
        first, last = names_from_google(idinfo)
        if first and not (user.first_name or "").strip():
            user.first_name = first
            update_fields.append("first_name")
        if last and not (user.last_name or "").strip():
            user.last_name = last
            update_fields.append("last_name")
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


def _google_login_block(user):
    """Staff, deactivated, and deleted accounts cannot use patient Google login."""
    if user is None:
        return None
    if user.deleted_at is not None or not user.is_active:
        return GOOGLE_ACCOUNT_UNAVAILABLE
    if account_uses_single_session(user):
        return STAFF_NOT_PATIENT
    return None


def complete_google_login(token: str, request=None):
    idinfo = fetch_google_userinfo(token)
    email = idinfo["email"].strip()
    user = User.objects.filter(email__iexact=email).first()

    if user is None:
        try:
            with transaction.atomic():
                user = _create_google_patient(idinfo)
        except IntegrityError:
            user = User.objects.filter(email__iexact=email).first()
            block = _google_login_block(user)
            if user is None or block:
                raise GoogleAuthError(block or GOOGLE_FAILED)
            with transaction.atomic():
                user = User.objects.select_for_update().get(pk=user.pk)
                user = _prepare_existing_patient(user, idinfo)
        return build_auth_payload(user, request)

    block = _google_login_block(user)
    if block:
        raise GoogleAuthError(block)
    if is_login_locked(user):
        raise_account_locked(user)
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user.pk)
        user = _prepare_existing_patient(user, idinfo)
    return build_auth_payload(user, request)


class GoogleLoginSerializer(serializers.Serializer):
    access_token = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)
    credential = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)
    id_token = serializers.CharField(required=False, allow_blank=True, trim_whitespace=False)

    def validate(self, attrs):
        token = (
            attrs.get("access_token")
            or attrs.get("credential")
            or attrs.get("id_token")
            or ""
        ).strip()
        if not token:
            raise GoogleAuthError(GOOGLE_FAILED)
        attrs["token"] = token
        return attrs
