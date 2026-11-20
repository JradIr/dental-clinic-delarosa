from datetime import date

from django.db import transaction
from django.db.models import Case, Exists, ExpressionWrapper, IntegerField, OuterRef, Prefetch, Q, Value, When
from django.db.models.functions import ExtractDay, ExtractHour, ExtractMinute, ExtractMonth, ExtractYear
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from notifications.services import (
    notify_appointment_cancelled,
    notify_staff_visit_cancelled,
    notify_waiting_list_for_freed_slot,
)

from .braces_schedule import braces_plan_queryset, cancel_entire_braces_plan
from .mixins import StaffPermissionMixin
from config.pagination import PatientScopedListMixin
from .clinic_config import get_manual_closure, weekday_clinic_day
from users.models import UserRole
from users.permissions import IsAdminRole

from .change_requests import confirm_change_request, decline_change_request
from .models import Appointment, AppointmentChangeRequest, ClinicClosure, WaitingListEntry
from .serializers import (
    AppointmentCancelSerializer,
    AppointmentRescheduleSerializer,
    AvailableSlotsSerializer,
    BracesScheduleSerializer,
    ClinicClosureSerializer,
)
from .serializers_staff import (
    StaffAppointmentCreateSerializer,
    StaffAppointmentSerializer,
    StaffAppointmentUpdateSerializer,
    StaffWaitingListSerializer,
)
from .services import (
    calculate_cancellation_fee,
    get_next_available_slot,
    get_slots_meta,
    user_can_manage_clinic_closures,
)


def _staff_appointment_queryset():
    return Appointment.objects.select_related("patient", "dentist", "billing").prefetch_related(
        "procedures",
        "change_requests",
        Prefetch(
            "patient__user_roles",
            queryset=UserRole.objects.select_related("role"),
        ),
        Prefetch(
            "dentist__user_roles",
            queryset=UserRole.objects.select_related("role"),
        ),
    )


def _pending_change_request_exists():
    return Exists(
        AppointmentChangeRequest.objects.filter(
            appointment_id=OuterRef("pk"),
            status=AppointmentChangeRequest.Status.PENDING,
        )
    )


def _with_staff_list_order(queryset):
    today = timezone.localdate()
    upcoming = Q(appointment_date__gte=today)
    date_num = ExpressionWrapper(
        ExtractYear("appointment_date") * Value(10000)
        + ExtractMonth("appointment_date") * Value(100)
        + ExtractDay("appointment_date"),
        output_field=IntegerField(),
    )
    time_num = ExpressionWrapper(
        ExtractHour("start_time") * Value(60) + ExtractMinute("start_time"),
        output_field=IntegerField(),
    )
    return queryset.annotate(
        change_request_rank=Case(
            When(_pending_change_request_exists(), then=Value(0)),
            default=Value(1),
            output_field=IntegerField(),
        ),
        visit_timeframe=Case(
            When(upcoming, then=Value(0)),
            default=Value(1),
            output_field=IntegerField(),
        ),
        date_sort=Case(
            When(upcoming, then=date_num),
            default=ExpressionWrapper(date_num * Value(-1), output_field=IntegerField()),
            output_field=IntegerField(),
        ),
        time_sort=Case(
            When(upcoming, then=time_num),
            default=ExpressionWrapper(time_num * Value(-1), output_field=IntegerField()),
            output_field=IntegerField(),
        ),
    ).order_by(
        "change_request_rank",
        "visit_timeframe",
        "date_sort",
        "time_sort",
        "id",
    )


def _filter_appointments(queryset, request):
    qs = queryset
    date_str = request.query_params.get("date")
    if date_str:
        try:
            qs = qs.filter(appointment_date=date.fromisoformat(date_str))
        except ValueError:
            pass

    status_filter = request.query_params.get("status")
    if status_filter == "change_request":
        qs = qs.filter(_pending_change_request_exists())
    elif status_filter:
        qs = qs.filter(status=status_filter)

    search = request.query_params.get("search", "").strip()
    if search:
        qs = qs.filter(
            Q(patient__email__icontains=search)
            | Q(patient__first_name__icontains=search)
            | Q(patient__last_name__icontains=search)
        )

    patient_id = request.query_params.get("patient_id")
    if patient_id:
        try:
            qs = qs.filter(patient_id=int(patient_id))
        except (TypeError, ValueError):
            pass
    return qs


class StaffAppointmentListCreateView(PatientScopedListMixin, StaffPermissionMixin, generics.ListCreateAPIView):
    staff_permissions = {
        "GET": "appointments.view",
        "POST": "appointments.create",
    }

    def get_serializer_class(self):
        if self.request.method == "POST":
            return StaffAppointmentCreateSerializer
        return StaffAppointmentSerializer

    def get_queryset(self):
        return _with_staff_list_order(
            _filter_appointments(_staff_appointment_queryset(), self.request)
        )

    def create(self, request, *args, **kwargs):
        serializer = StaffAppointmentCreateSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save()
        appointment = _staff_appointment_queryset().get(pk=appointment.pk)
        return Response(
            StaffAppointmentSerializer(appointment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class StaffBracesPlanListView(StaffPermissionMixin, APIView):
    staff_permissions = {"GET": "appointments.view"}

    def get(self, request):
        patient_id = request.query_params.get("patient_id")
        if not patient_id:
            return Response(
                {"detail": "patient_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        plans = braces_plan_queryset().filter(patient_id=patient_id)
        return Response(BracesScheduleSerializer(plans, many=True).data)


class StaffBracesPlanCancelView(StaffPermissionMixin, APIView):
    permission_classes = [IsAuthenticated, IsAdminRole]
    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        reason = ""
        if hasattr(request.data, "get"):
            reason = request.data.get("reason") or ""
        plan = braces_plan_queryset().filter(pk=pk).first()
        if plan is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        with transaction.atomic():
            cancelled_ids = cancel_entire_braces_plan(
                plan,
                staff_user=request.user,
                reason=reason,
            )
        plan = braces_plan_queryset().get(pk=plan.pk)
        return Response(
            {
                "detail": "The remaining braces visits were cancelled.",
                "cancelled_count": len(cancelled_ids),
                "plan": BracesScheduleSerializer(plan).data,
            }
        )


class StaffAppointmentDetailView(StaffPermissionMixin, generics.RetrieveUpdateAPIView):
    staff_permissions = {
        "GET": "appointments.view",
        "PATCH": "appointments.update",
        "PUT": "appointments.update",
    }

    def get_serializer_class(self):
        if self.request.method in ("PATCH", "PUT"):
            return StaffAppointmentUpdateSerializer
        return StaffAppointmentSerializer

    def get_queryset(self):
        return _staff_appointment_queryset()

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        requested_status = request.data.get("status") if hasattr(request.data, "get") else None
        with transaction.atomic():
            instance = self.get_object()
            serializer = StaffAppointmentUpdateSerializer(
                instance,
                data=request.data,
                partial=partial,
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            instance.refresh_from_db()
            if requested_status and instance.status != requested_status:
                raise ValidationError(
                    {
                        "status": (
                            f"This visit stayed {instance.get_status_display()}."
                        )
                    }
                )
        return Response(StaffAppointmentSerializer(instance, context={"request": request}).data)


class StaffConfirmCashView(StaffPermissionMixin, APIView):
    """Receptionist or dentist confirms a cash pencil hold. Booking does not do this."""

    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        from billing.payment_services import confirm_cash_hold

        try:
            appointment = _staff_appointment_queryset().get(pk=pk)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        try:
            with transaction.atomic():
                confirm_cash_hold(appointment)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        appointment = _staff_appointment_queryset().get(pk=pk)
        return Response(
            StaffAppointmentSerializer(appointment, context={"request": request}).data
        )


class StaffAppointmentCancelView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.delete"}

    def post(self, request, pk):
        try:
            appointment = _staff_appointment_queryset().get(pk=pk)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        if appointment.status not in Appointment.ACTIVE_STATUSES:
            return Response(
                {"detail": "This appointment cannot be cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cancel_serializer = AppointmentCancelSerializer(data=request.data)
        cancel_serializer.is_valid(raise_exception=True)
        cancel_data = cancel_serializer.validated_data

        with transaction.atomic():
            fee = calculate_cancellation_fee(appointment)
            appointment.status = Appointment.Status.CANCELLED
            appointment.cancellation_fee = fee
            appointment.cancellation_reason = cancel_data["cancellation_reason"]
            appointment.cancellation_details = cancel_data.get(
                "cancellation_details", ""
            )
            appointment.save(
                update_fields=[
                    "status",
                    "cancellation_fee",
                    "cancellation_reason",
                    "cancellation_details",
                    "updated_at",
                ]
            )

            from billing.services import apply_cancellation_billing

            apply_cancellation_billing(appointment, fee)

            appointment.refresh_from_db()
            if appointment.status != Appointment.Status.CANCELLED:
                raise ValidationError(
                    {"status": "This visit was not cancelled."}
                )

            notify_appointment_cancelled(appointment, fee)
            notify_staff_visit_cancelled(appointment, fee)
            procedure_ids = list(appointment.procedures.values_list("id", flat=True))
            notify_waiting_list_for_freed_slot(
                appointment.appointment_date,
                procedure_ids,
                start_time=appointment.start_time,
                exclude_patient=appointment.patient,
            )

        data = StaffAppointmentSerializer(appointment, context={"request": request}).data
        data["message"] = "Appointment cancelled successfully."
        return Response(data)


class StaffAppointmentChangeRequestConfirmView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        try:
            appointment = _staff_appointment_queryset().get(pk=pk)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)
        confirm_change_request(appointment, request.user)
        appointment = _staff_appointment_queryset().get(pk=pk)
        return Response(
            StaffAppointmentSerializer(appointment, context={"request": request}).data
        )


class StaffAppointmentChangeRequestDeclineView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        try:
            appointment = _staff_appointment_queryset().get(pk=pk)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)
        decline_change_request(appointment, request.user)
        appointment = _staff_appointment_queryset().get(pk=pk)
        return Response(
            StaffAppointmentSerializer(appointment, context={"request": request}).data
        )


class StaffAppointmentRescheduleView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        try:
            appointment = _staff_appointment_queryset().get(pk=pk)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        if appointment.status not in Appointment.ACTIVE_STATUSES:
            return Response(
                {"detail": "This appointment cannot be rescheduled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AppointmentRescheduleSerializer(
            data=request.data,
            context={"appointment": appointment},
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save_reschedule(appointment)
        return Response(StaffAppointmentSerializer(appointment, context={"request": request}).data)


class StaffScheduleView(StaffPermissionMixin, APIView):
    staff_permissions = {"GET": "appointments.view"}

    def get(self, request):
        date_str = request.query_params.get("date")
        if not date_str:
            return Response(
                {"detail": "date query parameter is required (YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            schedule_date = date.fromisoformat(date_str)
        except ValueError:
            return Response(
                {"detail": "Invalid date format. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        appointments = (
            _staff_appointment_queryset()
            .filter(appointment_date=schedule_date)
            .exclude(status=Appointment.Status.CANCELLED)
            .order_by("start_time")
        )
        closure = get_manual_closure(schedule_date)
        return Response(
            {
                "date": schedule_date.isoformat(),
                "is_sunday": schedule_date.weekday() == 6,
                "can_manage_closure": user_can_manage_clinic_closures(request.user),
                "closure": (
                    {"date": closure.closed_date.isoformat(), "reason": closure.reason}
                    if closure
                    else None
                ),
                "appointments": StaffAppointmentSerializer(
                    appointments, many=True, context={"request": request}
                ).data,
            }
        )


class StaffClinicClosureView(StaffPermissionMixin, APIView):
    staff_permissions = {
        "GET": "appointments.view",
        "POST": "appointments.view",
        "DELETE": "appointments.view",
    }

    def _forbid_if_needed(self, request):
        if user_can_manage_clinic_closures(request.user):
            return None
        return Response(
            {"detail": "Only an admin or dentist can close or open a clinic day."},
            status=status.HTTP_403_FORBIDDEN,
        )

    def post(self, request):
        forbidden = self._forbid_if_needed(request)
        if forbidden:
            return forbidden
        serializer = ClinicClosureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        closed_date = serializer.validated_data["date"]
        reason = serializer.validated_data["reason"]
        if ClinicClosure.objects.filter(closed_date=closed_date).exists():
            return Response(
                {"date": "This date is already closed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        closure = ClinicClosure.objects.create(
            closed_date=closed_date,
            reason=reason,
            created_by=request.user,
        )
        return Response(
            {"date": closure.closed_date.isoformat(), "reason": closure.reason},
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request, closed_date=None):
        forbidden = self._forbid_if_needed(request)
        if forbidden:
            return forbidden
        if not closed_date:
            return Response(
                {"detail": "Date is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            day = date.fromisoformat(closed_date)
        except ValueError:
            return Response(
                {"detail": "Invalid date format. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not weekday_clinic_day(day):
            return Response(
                {"detail": "Sunday stays closed and cannot be opened from this control."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        deleted, _ = ClinicClosure.objects.filter(closed_date=day).delete()
        if not deleted:
            return Response(
                {"detail": "This date is not marked closed."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class StaffWaitingListView(StaffPermissionMixin, generics.ListAPIView):
    staff_permissions = {"GET": "appointments.view"}
    serializer_class = StaffWaitingListSerializer

    def get_queryset(self):
        qs = WaitingListEntry.objects.filter(is_active=True).select_related(
            "patient"
        ).prefetch_related("procedures")
        search = self.request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(
                Q(patient__email__icontains=search)
                | Q(patient__first_name__icontains=search)
                | Q(patient__last_name__icontains=search)
            )
        suggested = self.request.query_params.get("suggested", "").lower()
        if suggested in ("true", "1"):
            qs = qs.filter(suggested_for_date__isnull=False)
        return qs.order_by("-suggested_for_date", "-created_at")


class StaffWaitingListDeactivateView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.update"}

    def post(self, request, pk):
        try:
            entry = WaitingListEntry.objects.select_related("patient").get(
                pk=pk,
                is_active=True,
            )
        except WaitingListEntry.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)
        entry.is_active = False
        entry.save(update_fields=["is_active"])
        return Response(StaffWaitingListSerializer(entry).data)


class StaffWaitingListBookView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "appointments.create"}

    def post(self, request, pk):
        try:
            entry = (
                WaitingListEntry.objects.select_related("patient")
                .prefetch_related("procedures")
                .get(pk=pk, is_active=True)
            )
        except WaitingListEntry.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        procedure_ids = list(entry.procedures.values_list("id", flat=True))
        if not procedure_ids:
            return Response(
                {"detail": "Waiting list entry has no procedures."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payload = {
            "patient_id": entry.patient_id,
            "procedure_ids": procedure_ids,
            "appointment_date": request.data.get("appointment_date"),
            "start_time": request.data.get("start_time"),
            "booking_type": request.data.get("booking_type", "pencil"),
            "notes": request.data.get("notes") or entry.notes,
        }
        serializer = StaffAppointmentCreateSerializer(
            data=payload,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save()
        entry.is_active = False
        entry.suggested_for_date = None
        entry.save(update_fields=["is_active", "suggested_for_date"])
        return Response(
            StaffAppointmentSerializer(appointment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class StaffAvailableSlotsView(StaffPermissionMixin, APIView):
    staff_permissions = {"GET": "appointments.view"}

    def get(self, request):
        serializer = AvailableSlotsSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        meta = get_slots_meta(
            serializer.validated_data["date"],
            serializer.validated_data["duration_minutes"],
        )
        return Response(meta)


class StaffNextAvailableSlotView(StaffPermissionMixin, APIView):
    staff_permissions = {"GET": "appointments.view"}

    def get(self, request):
        date_str = request.query_params.get("date")
        duration_str = request.query_params.get("duration_minutes")
        if not date_str or duration_str is None:
            return Response(
                {"detail": "date and duration_minutes query parameters are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            slot_date = date.fromisoformat(date_str)
            duration_minutes = int(duration_str)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Invalid date or duration_minutes."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if duration_minutes < 1:
            return Response(
                {"detail": "duration_minutes must be at least 1."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = get_next_available_slot(slot_date, duration_minutes)
        if result:
            return Response(result)

        meta = get_slots_meta(slot_date, duration_minutes)
        return Response(
            {
                "date": slot_date.isoformat(),
                "start_time": None,
                "end_time": None,
                "duration_minutes": duration_minutes,
                "message": meta["message"] or "No available slots on this date.",
            }
        )
