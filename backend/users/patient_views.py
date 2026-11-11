from django.db import transaction
from django.db.models import Case, IntegerField, Q, Value, When
from django.db.models.functions import Lower
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .email_utils import can_deliver_email
from .password_invite import send_patient_password_invite
from .permissions import HasClinicPermission, IsClinicStaffMember
from .models import Role, User
from .serializers import (
    StaffPatientCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
    WalkInPatientCreateSerializer,
)


class PasswordInviteFailed(Exception):
    pass


def _wants_demo_account(data) -> bool:
    value = data.get("demo_account") if hasattr(data, "get") else None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value == 1
    if value is None:
        return False
    return str(value).strip().lower() in {"1", "true", "yes", "on"}


class PatientViewSet(viewsets.ModelViewSet):
    """Patient registry — users with the ``user`` role."""

    permission_classes = [IsAuthenticated, IsClinicStaffMember, HasClinicPermission]
    permission_map = {
        "list": ["patients.view"],
        "retrieve": ["patients.view"],
        "create": ["patients.create"],
        "walk_in": ["patients.create"],
        "update": ["patients.update"],
        "partial_update": ["patients.update"],
        "destroy": ["patients.delete"],
    }

    def get_queryset(self):
        qs = (
            User.objects.filter(
                user_roles__role__slug=Role.USER,
            )
            .distinct()
            .select_related("patient_profile")
            .prefetch_related("user_roles__role")
        )
        if self.action == "list":
            return self._apply_list_filters(qs)
        return qs.order_by("-created_at")

    def _apply_list_filters(self, qs):
        status_filter = (self.request.query_params.get("status") or "active").strip().lower()
        if status_filter not in {"active", "inactive", "all"}:
            status_filter = "active"
        if status_filter == "active":
            qs = qs.filter(deleted_at__isnull=True)
        elif status_filter == "inactive":
            qs = qs.filter(deleted_at__isnull=False)

        search = self.request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(phone__icontains=search)
            )
        return self._apply_list_sort(qs)

    def _apply_list_sort(self, qs):
        sort = (self.request.query_params.get("sort") or "newest").strip().lower()
        if sort == "name_asc":
            return qs.order_by(Lower("first_name"), Lower("last_name"), Lower("email"), "id")
        if sort == "name_desc":
            return qs.order_by(
                Lower("first_name").desc(),
                Lower("last_name").desc(),
                Lower("email").desc(),
                "id",
            )
        if sort == "email_asc":
            return qs.order_by(Lower("email"), "id")
        if sort == "phone":
            return qs.annotate(
                _phone_blank=Case(
                    When(phone=""),
                    then=Value(1),
                    default=Value(0),
                    output_field=IntegerField(),
                )
            ).order_by("_phone_blank", "phone", "id")
        return qs.order_by("-created_at", "-id")

    def get_serializer_class(self):
        if self.action == "create":
            return StaffPatientCreateSerializer
        if self.action == "walk_in":
            return WalkInPatientCreateSerializer
        if self.action in ("update", "partial_update"):
            return UserUpdateSerializer
        return UserSerializer

    def perform_destroy(self, instance):
        instance.soft_delete()

    def create(self, request, *args, **kwargs):
        demo_account = _wants_demo_account(request.data)
        if not demo_account and not can_deliver_email():
            return Response(
                {
                    "detail": (
                        "Unable to send the password email right now. "
                        "The patient was not created."
                    ),
                    "code": "smtp_not_configured",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if serializer.validated_data.get("demo_account"):
            user = serializer.save()
            user = self.get_queryset().get(pk=user.pk)
            return Response(
                UserSerializer(user, context={"request": request}).data,
                status=status.HTTP_201_CREATED,
            )

        try:
            with transaction.atomic():
                user = serializer.save()
                sent, _error = send_patient_password_invite(user)
                if not sent:
                    raise PasswordInviteFailed
                user_id = user.pk
        except PasswordInviteFailed:
            return Response(
                {
                    "detail": (
                        "Unable to send the password email. "
                        "The patient was not created. Try again."
                    ),
                    "code": "smtp_send_failed",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        user = self.get_queryset().get(pk=user_id)
        return Response(
            UserSerializer(user, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        instance = self.get_queryset().get(pk=instance.pk)
        return Response(
            UserSerializer(instance, context={"request": request}).data,
        )

    @action(detail=False, methods=["post"], url_path="walk-in")
    def walk_in(self, request):
        serializer = WalkInPatientCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user = self.get_queryset().get(pk=user.pk)
        return Response(
            UserSerializer(user, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )
