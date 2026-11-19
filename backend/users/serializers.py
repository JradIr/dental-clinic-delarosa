from datetime import date

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction

from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from django.utils.crypto import get_random_string
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import ClinicPermission, PatientProfile, Role, RolePermission, User, UserRole
from .patient_account import get_patient_profile
from .phone_utils import validate_ph_mobile
from .serializers_intake import INTAKE_FIELD_NAMES, PatientIntakeSerializer, extract_intake_data
from .activity import (
    account_uses_single_session,
    limit_staff_access_token,
    release_idle_staff_session,
    staff_session_is_in_use,
    touch_staff_activity,
)
from .name_password import (
    PersonNameFieldsMixin,
    validate_password_no_whitespace,
)
from .login_lockout import (
    PATIENT_UNKNOWN,
    PATIENT_WRONG_PASSWORD,
    STAFF_GENERIC,
    audit_login_event,
    clear_login_failures,
    is_login_locked,
    is_patient_portal,
    raise_account_locked,
    record_failed_login,
)
from .signup_otp import signup_otp_blocks_login
from .walk_in import generate_walk_in_email, is_walk_in_placeholder_email


def _ph_mobile_or_error(value, *, required=False):
    try:
        return validate_ph_mobile(value, required=required)
    except ValueError as exc:
        raise serializers.ValidationError(str(exc)) from exc

PATIENT_PROFILE_FIELD_NAMES = [
    "date_of_birth",
    "sex",
    "civil_status",
    "address",
    "medical_history",
    "allergies",
    "emergency_contact_name",
    "emergency_contact_phone",
] + INTAKE_FIELD_NAMES


def compute_age(date_of_birth):
    if not date_of_birth:
        return None
    today = date.today()
    return today.year - date_of_birth.year - (
        (today.month, today.day) < (date_of_birth.month, date_of_birth.day)
    )


def validate_patient_birth_date(value):
    if value is None:
        return value
    today = date.today()
    if value > today:
        raise serializers.ValidationError(
            "Date of birth cannot be after the current year."
        )
    try:
        earliest = today.replace(year=today.year - 120)
    except ValueError:
        earliest = today.replace(year=today.year - 120, day=28)
    if value < earliest:
        raise serializers.ValidationError(
            "Date of birth is too far from the current year."
        )
    return value


def upsert_patient_profile(user, profile_data):
    if not profile_data or not user.is_patient_user:
        return
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    for field, value in profile_data.items():
        setattr(profile, field, value)
    profile.save()


class ClinicPermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClinicPermission
        fields = [
            "id",
            "codename",
            "name",
            "module",
            "action",
            "description",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class RolePermissionSerializer(serializers.ModelSerializer):
    permission = ClinicPermissionSerializer(read_only=True)
    permission_id = serializers.PrimaryKeyRelatedField(
        queryset=ClinicPermission.objects.all(),
        source="permission",
        write_only=True,
    )
    role_name = serializers.CharField(source="role.name", read_only=True)

    class Meta:
        model = RolePermission
        fields = [
            "id",
            "role",
            "role_name",
            "permission",
            "permission_id",
            "granted_at",
        ]
        read_only_fields = ["id", "granted_at"]


class RoleSerializer(serializers.ModelSerializer):
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = Role
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "is_system_role",
            "permissions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_system_role", "created_at", "updated_at"]

    def get_permissions(self, obj):
        permissions = ClinicPermission.objects.filter(role_permissions__role=obj)
        return ClinicPermissionSerializer(permissions, many=True).data


class UserRoleSerializer(serializers.ModelSerializer):
    role = RoleSerializer(read_only=True)
    role_id = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(),
        source="role",
        write_only=True,
    )
    user_email = serializers.EmailField(source="user.email", read_only=True)
    assigned_by_email = serializers.EmailField(
        source="assigned_by.email",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = UserRole
        fields = [
            "id",
            "user",
            "user_email",
            "role",
            "role_id",
            "assigned_by",
            "assigned_by_email",
            "assigned_at",
        ]
        read_only_fields = ["id", "assigned_by", "assigned_at"]

    def validate_role_id(self, value):
        if value.slug == Role.ADMIN:
            request = self.context.get("request")
            actor = getattr(request, "user", None)
            if not actor or not actor.is_superuser:
                raise serializers.ValidationError(
                    "Only a superuser can assign the admin role."
                )
        return value


class UserSerializer(PersonNameFieldsMixin, serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    role_slugs = serializers.ListField(child=serializers.CharField(), read_only=True)
    permission_codenames = serializers.ListField(
        child=serializers.CharField(),
        read_only=True,
    )
    roles = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    date_of_birth = serializers.SerializerMethodField()
    medical_history = serializers.SerializerMethodField()
    allergies = serializers.SerializerMethodField()
    emergency_contact_name = serializers.SerializerMethodField()
    emergency_contact_phone = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()
    is_walk_in_account = serializers.SerializerMethodField()
    sex = serializers.SerializerMethodField()
    civil_status = serializers.SerializerMethodField()
    address = serializers.SerializerMethodField()
    patient_intake = serializers.SerializerMethodField()
    email_verification_required = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "avatar_url",
            "date_of_birth",
            "sex",
            "civil_status",
            "address",
            "patient_intake",
            "medical_history",
            "allergies",
            "emergency_contact_name",
            "emergency_contact_phone",
            "age",
            "is_walk_in_account",
            "email_verification_required",
            "is_active",
            "is_staff",
            "is_superuser",
            "email_verified_at",
            "role_slugs",
            "permission_codenames",
            "roles",
            "last_login",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "is_staff",
            "is_superuser",
            "email_verified_at",
            "last_login",
            "created_at",
            "updated_at",
        ]

    def get_avatar_url(self, obj):
        from config.media_urls import absolute_media_url

        request = self.context.get("request")
        return absolute_media_url(request, obj.avatar) or obj.avatar_url or None

    def get_roles(self, obj):
        roles = Role.objects.filter(user_roles__user=obj)
        return RoleSerializer(roles, many=True).data

    def get_date_of_birth(self, obj):
        profile = get_patient_profile(obj)
        return profile.date_of_birth if profile else None

    def get_medical_history(self, obj):
        profile = get_patient_profile(obj)
        return profile.medical_history if profile else ""

    def get_allergies(self, obj):
        profile = get_patient_profile(obj)
        return profile.allergies if profile else ""

    def get_emergency_contact_name(self, obj):
        profile = get_patient_profile(obj)
        return profile.emergency_contact_name if profile else ""

    def get_emergency_contact_phone(self, obj):
        profile = get_patient_profile(obj)
        return profile.emergency_contact_phone if profile else ""

    def get_age(self, obj):
        profile = get_patient_profile(obj)
        return compute_age(profile.date_of_birth) if profile else None

    def get_is_walk_in_account(self, obj):
        profile = get_patient_profile(obj)
        return bool(profile and profile.is_walk_in_account)

    def get_sex(self, obj):
        profile = get_patient_profile(obj)
        return profile.sex if profile else ""

    def get_civil_status(self, obj):
        profile = get_patient_profile(obj)
        return profile.civil_status if profile else ""

    def get_address(self, obj):
        profile = get_patient_profile(obj)
        return profile.address if profile else ""

    def get_patient_intake(self, obj):
        profile = get_patient_profile(obj)
        if not profile:
            return PatientIntakeSerializer(PatientProfile()).data
        return PatientIntakeSerializer(profile).data

    def get_email_verification_required(self, obj):
        # Verification is optional; never block booking or UI on this flag.
        return False


class WalkInPatientCreateSerializer(PersonNameFieldsMixin, serializers.Serializer):
    """Staff-only walk-in registration — no password or real email required."""

    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    phone = serializers.CharField(max_length=20)
    email = serializers.EmailField(required=False, allow_blank=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    sex = serializers.ChoiceField(
        choices=PatientProfile.Sex.choices, required=False, allow_blank=True
    )
    civil_status = serializers.ChoiceField(
        choices=PatientProfile.CivilStatus.choices, required=False, allow_blank=True
    )
    address = serializers.CharField(required=False, allow_blank=True)
    medical_history = serializers.CharField(required=False, allow_blank=True)
    allergies = serializers.CharField(required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(
        required=False, allow_blank=True, max_length=150
    )
    emergency_contact_phone = serializers.CharField(
        required=False, allow_blank=True, max_length=20
    )

    def validate_phone(self, value):
        return _ph_mobile_or_error(value, required=True)

    def validate_date_of_birth(self, value):
        return validate_patient_birth_date(value)

    def validate_emergency_contact_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_email(self, value):
        value = (value or "").strip()
        if not value:
            return None
        if is_walk_in_placeholder_email(value):
            raise serializers.ValidationError("Use a real patient email or leave blank.")
        if User.objects.filter(email__iexact=value, deleted_at__isnull=True).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def create(self, validated_data):
        profile_data = {}
        for field in PATIENT_PROFILE_FIELD_NAMES:
            if field in validated_data:
                profile_data[field] = validated_data.pop(field)

        email = validated_data.pop("email", None) or generate_walk_in_email()
        role = Role.objects.get(slug=Role.USER)
        user = User(
            email=email,
            first_name=validated_data["first_name"].strip(),
            last_name=validated_data["last_name"].strip(),
            phone=validated_data["phone"],
            is_active=True,
            email_verified_at=None,
        )
        user.set_unusable_password()
        user.save()
        UserRole.objects.create(user=user, role=role)

        profile, _ = PatientProfile.objects.get_or_create(user=user)
        profile.is_walk_in_account = True
        for field, value in profile_data.items():
            setattr(profile, field, value)
        profile.save()
        return user


class StaffPatientCreateSerializer(PersonNameFieldsMixin, serializers.ModelSerializer):
    """Staff registers a portal patient. The clinic does not choose the password
    unless this is a demo / beta account."""

    demo_account = serializers.BooleanField(required=False, default=False, write_only=True)
    password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, trim_whitespace=False
    )

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "first_name",
            "last_name",
            "phone",
            "demo_account",
            "password",
        ]
        extra_kwargs = {
            "username": {"required": False, "allow_blank": True},
            "last_name": {"required": False, "allow_blank": True},
            "phone": {"required": False, "allow_blank": True},
        }

    def validate_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_email(self, value):
        value = (value or "").strip()
        if is_walk_in_placeholder_email(value):
            raise serializers.ValidationError("Enter the patient's real email address.")
        if User.objects.filter(email__iexact=value, deleted_at__isnull=True).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        demo = attrs.get("demo_account")
        password = attrs.get("password")
        if demo:
            if not password:
                raise serializers.ValidationError(
                    {"password": "Enter a password for the demo account."}
                )
            password = validate_password_no_whitespace(password)
            try:
                validate_password(password)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"password": list(exc.messages)})
            attrs["password"] = password
        else:
            attrs.pop("password", None)
        return attrs

    def create(self, validated_data):
        demo = validated_data.pop("demo_account", False)
        password = validated_data.pop("password", None)
        if not demo:
            password = get_random_string(48)
        email = validated_data["email"]
        username = (validated_data.get("username") or "").strip() or email
        role = Role.objects.get(slug=Role.USER)
        user = User.objects.create_user(
            email=email,
            username=username,
            first_name=(validated_data.get("first_name") or "").strip(),
            last_name=(validated_data.get("last_name") or "").strip(),
            phone=validated_data.get("phone") or "",
            password=password,
            is_staff=False,
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=user, role=role)
        upsert_patient_profile(user, {})
        return user


class PublicRegisterSerializer(PersonNameFieldsMixin, serializers.ModelSerializer):
    """Public patient self-registration — always assigns the `user` role."""

    password = serializers.CharField(
        write_only=True, validators=[validate_password], trim_whitespace=False
    )
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    sex = serializers.ChoiceField(
        choices=PatientProfile.Sex.choices, required=False, allow_blank=True
    )
    civil_status = serializers.ChoiceField(
        choices=PatientProfile.CivilStatus.choices, required=False, allow_blank=True
    )
    address = serializers.CharField(required=False, allow_blank=True)
    medical_history = serializers.CharField(required=False, allow_blank=True)
    allergies = serializers.CharField(required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    emergency_contact_phone = serializers.CharField(required=False, allow_blank=True, max_length=20)

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "first_name",
            "last_name",
            "phone",
            "password",
            "password_confirm",
            "date_of_birth",
            "sex",
            "civil_status",
            "address",
            "medical_history",
            "allergies",
            "emergency_contact_name",
            "emergency_contact_phone",
        ]

    def validate_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_date_of_birth(self, value):
        return validate_patient_birth_date(value)

    def validate_emergency_contact_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_password(self, value):
        return validate_password_no_whitespace(value)

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )
        return attrs

    def create(self, validated_data):
        profile_data = {}
        for field in PATIENT_PROFILE_FIELD_NAMES:
            if field in validated_data:
                profile_data[field] = validated_data.pop(field)

        password = validated_data.pop("password")
        role = Role.objects.get(slug=Role.USER)
        user = User.objects.create_user(
            password=password,
            is_staff=False,
            email_verified_at=None,
            **validated_data,
        )
        UserRole.objects.create(user=user, role=role)
        upsert_patient_profile(user, profile_data)
        return user


class UserCreateSerializer(PersonNameFieldsMixin, serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, validators=[validate_password], trim_whitespace=False
    )
    password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)
    role_slug = serializers.SlugField(write_only=True)

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "first_name",
            "last_name",
            "phone",
            "password",
            "password_confirm",
            "role_slug",
        ]

    def validate_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_role_slug(self, value):
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if value == Role.ADMIN:
            if not actor or not getattr(actor, "is_superuser", False):
                raise serializers.ValidationError(
                    "Only a superuser can create an admin account."
                )
        elif value not in {Role.DENTIST, Role.RECEPTIONIST}:
            raise serializers.ValidationError(
                "Only dentist or receptionist accounts can be created through this endpoint."
            )
        if not Role.objects.filter(slug=value).exists():
            raise serializers.ValidationError("Invalid role.")
        return value

    def validate_password(self, value):
        return validate_password_no_whitespace(value)

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError(
                {"password_confirm": "Passwords do not match."}
            )
        return attrs

    def create(self, validated_data):
        role_slug = validated_data.pop("role_slug")
        password = validated_data.pop("password")
        role = Role.objects.get(slug=role_slug)

        is_staff = role_slug in [Role.ADMIN, Role.DENTIST, Role.RECEPTIONIST]
        user = User.objects.create_user(
            password=password,
            is_staff=is_staff,
            is_superuser=False,
            **validated_data,
        )
        UserRole.objects.create(user=user, role=role)
        return user


class UserUpdateSerializer(PersonNameFieldsMixin, serializers.ModelSerializer):
    email = serializers.EmailField(required=False)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    sex = serializers.ChoiceField(
        choices=PatientProfile.Sex.choices, required=False, allow_blank=True
    )
    civil_status = serializers.ChoiceField(
        choices=PatientProfile.CivilStatus.choices, required=False, allow_blank=True
    )
    address = serializers.CharField(required=False, allow_blank=True)
    medical_history = serializers.CharField(required=False, allow_blank=True)
    allergies = serializers.CharField(required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    emergency_contact_phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    patient_intake = serializers.DictField(required=False)

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "first_name",
            "last_name",
            "phone",
            "date_of_birth",
            "sex",
            "civil_status",
            "address",
            "medical_history",
            "allergies",
            "emergency_contact_name",
            "emergency_contact_phone",
            "patient_intake",
        ]

    def validate_phone(self, value):
        # Patients need a phone to book; if they send one it must be a PH mobile.
        # Blank is allowed for staff profiles / partial updates.
        return _ph_mobile_or_error(value, required=False)

    def validate_date_of_birth(self, value):
        return validate_patient_birth_date(value)

    def validate_emergency_contact_phone(self, value):
        return _ph_mobile_or_error(value, required=False)

    def validate_email(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("Email cannot be blank.")
        profile = get_patient_profile(self.instance)
        if not profile or not profile.is_walk_in_account:
            raise serializers.ValidationError(
                "Email can only be updated for walk-in accounts."
            )
        if is_walk_in_placeholder_email(value):
            raise serializers.ValidationError("Provide a real patient email address.")
        if (
            User.objects.filter(email__iexact=value, deleted_at__isnull=True)
            .exclude(pk=self.instance.pk)
            .exists()
        ):
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def update(self, instance, validated_data):
        intake_data = extract_intake_data(validated_data)
        profile_data = {}
        for field in PATIENT_PROFILE_FIELD_NAMES:
            if field in validated_data:
                profile_data[field] = validated_data.pop(field)
        profile_data.update(intake_data)

        if "email" in validated_data:
            instance.email = validated_data.pop("email")

        instance = super().update(instance, validated_data)
        upsert_patient_profile(instance, profile_data)

        profile = get_patient_profile(instance)
        if (
            profile
            and profile.is_walk_in_account
            and instance.email
            and not is_walk_in_placeholder_email(instance.email)
        ):
            profile.is_walk_in_account = False
            profile.save(update_fields=["is_walk_in_account", "updated_at"])

        return instance


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(
        write_only=True, validators=[validate_password], trim_whitespace=False
    )
    new_password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_new_password(self, value):
        return validate_password_no_whitespace(value)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError(
                {"new_password_confirm": "Passwords do not match."}
            )
        return attrs

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = "email"
    portal = serializers.CharField(required=False, allow_blank=True, default="")

    def _credentials_error(self, patient_portal, *, patient_wrong_password=False):
        if patient_portal:
            if patient_wrong_password:
                raise serializers.ValidationError(PATIENT_WRONG_PASSWORD)
            raise serializers.ValidationError(PATIENT_UNKNOWN)
        raise serializers.ValidationError(STAFF_GENERIC)

    def _handle_wrong_password(self, request, user, patient_portal):
        updated = record_failed_login(user)
        staff_account = account_uses_single_session(updated)
        if is_login_locked(updated):
            audit_login_event(
                request,
                updated,
                f"Account locked after failed logins for {updated.email}",
            )
            if patient_portal and staff_account:
                raise serializers.ValidationError(PATIENT_UNKNOWN)
            raise_account_locked(updated)
        audit_login_event(request, updated, f"Failed login for {updated.email}")
        self._credentials_error(
            patient_portal,
            patient_wrong_password=not staff_account,
        )

    def validate(self, attrs):
        identifier = (attrs.get("email") or attrs.get("username") or "").strip()
        password = attrs.get("password")
        patient_portal = is_patient_portal(attrs)
        request = self.context.get("request")

        if not identifier or not password:
            raise serializers.ValidationError("Email/username and password are required.")

        user = (
            User.objects.filter(deleted_at__isnull=True, email__iexact=identifier).first()
            or User.objects.filter(
                deleted_at__isnull=True, username__iexact=identifier
            ).first()
        )

        if not user:
            audit_login_event(request, None, "Failed login for unknown email")
            self._credentials_error(patient_portal)

        if is_login_locked(user):
            if patient_portal and account_uses_single_session(user):
                raise serializers.ValidationError(PATIENT_UNKNOWN)
            raise_account_locked(user)

        if not user.is_active:
            self._credentials_error(patient_portal)

        if not user.check_password(password):
            self._handle_wrong_password(request, user, patient_portal)

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            clear_login_failures(user)

        profile = get_patient_profile(user)
        if profile and profile.is_walk_in_account:
            raise serializers.ValidationError(
                "This account was created at the clinic and cannot sign in online. "
                "Ask reception to add your email, or register at the patient portal."
            )

        if signup_otp_blocks_login(user):
            raise serializers.ValidationError(
                "Enter the 6-digit code we emailed you before signing in. "
                "The code expires in 10 minutes."
            )

        if account_uses_single_session(user):
            with transaction.atomic():
                locked = User.objects.select_for_update().get(pk=user.pk)
                if staff_session_is_in_use(locked):
                    raise serializers.ValidationError(
                        "This account is currently in use. You cannot log in right now."
                    )
                release_idle_staff_session(locked)
                touch_staff_activity(locked)
                user = locked

        self.user = user
        refresh = self.get_token(user)
        if account_uses_single_session(user):
            access = limit_staff_access_token(refresh)
        else:
            access = str(refresh.access_token)
        return {
            "refresh": str(refresh),
            "access": access,
            "user": UserSerializer(self.user, context=self.context).data,
        }

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["email"] = user.email
        token["full_name"] = user.full_name
        token["role_slugs"] = user.role_slugs
        token["permission_codenames"] = user.permission_codenames
        return token


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class VerifyEmailSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)


class ConfirmSignupCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=12)

    def validate_code(self, value):
        digits = "".join(ch for ch in str(value or "") if ch.isdigit())
        if len(digits) != 6:
            raise serializers.ValidationError("Enter the 6-digit code from your email.")
        return digits


class ResendSignupCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password_confirm = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_new_password(self, value):
        return validate_password_no_whitespace(value)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError(
                {"new_password_confirm": "Passwords do not match."}
            )
        validate_password(attrs["new_password"])
        return attrs
