from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Case, IntegerField, Value, When
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from notifications.services import (
    notify_appointment_cancelled,
    notify_staff_patient_cancelled,
    notify_waiting_list_for_freed_slot,
)
from users.permissions import IsPatientUser, IsPatientUserOrClinicStaff

from .braces_schedule import SERIES_MONTHLY, braces_plan_queryset
from .clinic_config import get_clinic_info
from .change_requests import (
    BRACES_REQUEST_ONLY_MESSAGE,
    create_patient_change_request,
    is_confirmed_braces_visit,
)
from .models import Appointment, ClinicClosure, Procedure, ProcedurePackage, WaitingListEntry
from .serializers import (
    AppointmentCancelSerializer,
    AppointmentChangeRequestCreateSerializer,
    AppointmentChangeRequestSerializer,
    AppointmentCreateSerializer,
    AppointmentRescheduleSerializer,
    AppointmentSerializer,
    AvailableSlotsSerializer,
    BracesScheduleSerializer,
    ProcedurePackageSerializer,
    ProcedureSerializer,
    WaitingListSerializer,
)
from .services import (
    find_compatible_slots,
    get_slots_meta,
    ordinary_booking_window_message,
    release_expired_unpaid_holds,
    user_must_stay_in_ordinary_booking_window,
)


def _appointment_queryset():
    return Appointment.objects.select_related("dentist", "billing").prefetch_related(
        "procedures",
        "change_requests",
    )


class ProcedureListView(generics.ListAPIView):
    queryset = Procedure.objects.filter(is_active=True)
    serializer_class = ProcedureSerializer
    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]
    pagination_class = None


class ProcedurePackageListView(generics.ListAPIView):
    queryset = ProcedurePackage.objects.filter(is_active=True).prefetch_related("procedures")
    serializer_class = ProcedurePackageSerializer
    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]
    pagination_class = None


class ClinicInfoView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]

    def get(self, request):
        return Response(get_clinic_info())


class ClinicClosureListView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]

    def get(self, request):
        start_raw = request.query_params.get("from")
        end_raw = request.query_params.get("to")
        today = timezone.localdate()
        try:
            start = date.fromisoformat(start_raw) if start_raw else today
            end = date.fromisoformat(end_raw) if end_raw else start + timedelta(days=92)
        except ValueError:
            return Response(
                {"detail": "Invalid date format. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if end < start:
            start, end = end, start
        rows = ClinicClosure.objects.filter(
            closed_date__gte=start,
            closed_date__lte=end,
        ).order_by("closed_date")
        return Response(
            [{"date": row.closed_date.isoformat(), "reason": row.reason} for row in rows]
        )


class AvailableSlotsView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]

    def get(self, request):
        serializer = AvailableSlotsSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        slot_date = serializer.validated_data["date"]
        if user_must_stay_in_ordinary_booking_window(request.user):
            window_error = ordinary_booking_window_message(slot_date)
            if window_error:
                raise ValidationError({"date": window_error})
        meta = get_slots_meta(
            slot_date,
            serializer.validated_data["duration_minutes"],
        )
        return Response(meta)


class CompatibleSlotsView(APIView):
    """Return time slots automatically matched to selected procedure duration."""

    permission_classes = [IsAuthenticated, IsPatientUserOrClinicStaff]

    def get(self, request):
        package_id = request.query_params.get("package_id")
        procedure_ids = []
        if package_id:
            try:
                package_id = int(package_id)
            except (TypeError, ValueError):
                return Response(
                    {"detail": "Invalid package_id."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            raw_ids = request.query_params.get("procedure_ids", "")
            procedure_ids = [int(x) for x in raw_ids.split(",") if x.strip().isdigit()]
            if not procedure_ids:
                return Response(
                    {"detail": "procedure_ids or package_id is required."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        preferred_date = None
        date_str = request.query_params.get("date")
        if date_str:
            try:
                preferred_date = date.fromisoformat(date_str)
            except ValueError:
                return Response(
                    {"detail": "Invalid date format. Use YYYY-MM-DD."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if (
            preferred_date is not None
            and user_must_stay_in_ordinary_booking_window(request.user)
        ):
            window_error = ordinary_booking_window_message(preferred_date)
            if window_error:
                raise ValidationError({"date": window_error})
        result = find_compatible_slots(
            procedure_ids,
            preferred_date=preferred_date,
            package_id=package_id if package_id else None,
        )
        if result["procedures"] == [] and result["duration_minutes"] == 0:
            return Response(
                {"detail": "One or more procedures or the package are invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(result)


class AppointmentListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AppointmentCreateSerializer
        return AppointmentSerializer

    def get_queryset(self):
        release_expired_unpaid_holds(patient=self.request.user)
        qs = _appointment_queryset().filter(patient=self.request.user)
        status_filter = self.request.query_params.get("status")
        if status_filter == "active":
            qs = qs.filter(status__in=Appointment.ACTIVE_STATUSES).exclude(
                series_role=SERIES_MONTHLY
            )
            hold_statuses = (
                Appointment.Status.PENDING,
                Appointment.Status.PENCIL_BOOKED,
            )
            qs = qs.annotate(
                hold_rank=Case(
                    When(status__in=hold_statuses, then=Value(0)),
                    default=Value(1),
                    output_field=IntegerField(),
                )
            ).order_by("hold_rank", "appointment_date", "start_time")
        elif status_filter == "history":
            qs = qs.filter(
                status__in=[
                    Appointment.Status.CANCELLED,
                    Appointment.Status.COMPLETED,
                    Appointment.Status.NO_SHOW,
                ]
            )
        return qs

    def paginate_queryset(self, queryset):
        if self.request.query_params.get("status") == "active":
            return None
        return super().paginate_queryset(queryset)

    def create(self, request, *args, **kwargs):
        serializer = AppointmentCreateSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save()
        appointment = _appointment_queryset().get(pk=appointment.pk)
        return Response(
            AppointmentSerializer(appointment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class BracesPlanListView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def get(self, request):
        plans = braces_plan_queryset().filter(patient=request.user)
        return Response(BracesScheduleSerializer(plans, many=True).data)


class AppointmentDetailView(generics.RetrieveAPIView):
    serializer_class = AppointmentSerializer
    permission_classes = [IsAuthenticated, IsPatientUser]

    def get_queryset(self):
        release_expired_unpaid_holds(patient=self.request.user)
        return _appointment_queryset().filter(patient=self.request.user)


class AppointmentCancelView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request, pk):
        try:
            appointment = Appointment.objects.get(pk=pk, patient=request.user)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        if appointment.status not in Appointment.ACTIVE_STATUSES:
            return Response(
                {"detail": "This appointment cannot be cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if is_confirmed_braces_visit(appointment):
            return Response(
                {"detail": BRACES_REQUEST_ONLY_MESSAGE},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cancel_serializer = AppointmentCancelSerializer(data=request.data)
        cancel_serializer.is_valid(raise_exception=True)
        cancel_data = cancel_serializer.validated_data

        with transaction.atomic():
            fee = Decimal("0")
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

            notify_appointment_cancelled(appointment, fee)
            notify_staff_patient_cancelled(appointment, fee)
            procedure_ids = list(appointment.procedures.values_list("id", flat=True))
            notify_waiting_list_for_freed_slot(
                appointment.appointment_date,
                procedure_ids,
                start_time=appointment.start_time,
                exclude_patient=appointment.patient,
            )

        data = AppointmentSerializer(appointment, context={"request": request}).data
        data["message"] = "Appointment cancelled successfully."
        return Response(data)


class AppointmentRescheduleView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request, pk):
        try:
            appointment = Appointment.objects.get(pk=pk, patient=request.user)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        if is_confirmed_braces_visit(appointment):
            return Response(
                {"detail": BRACES_REQUEST_ONLY_MESSAGE},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if appointment.status == Appointment.Status.CONFIRMED:
            return Response(
                {
                    "detail": (
                        "This visit is already confirmed. Contact the clinic to reschedule. "
                        "A receptionist or dentist will move it to a new slot."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if appointment.status not in (
            Appointment.Status.PENDING,
            Appointment.Status.PENCIL_BOOKED,
        ):
            return Response(
                {"detail": "This appointment cannot be rescheduled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = AppointmentRescheduleSerializer(
            data=request.data,
            context={
                "appointment": appointment,
                "request": request,
                "enforce_ordinary_booking_window": True,
            },
        )
        serializer.is_valid(raise_exception=True)
        appointment = serializer.save_reschedule(appointment)
        return Response(
            AppointmentSerializer(appointment, context={"request": request}).data
        )


class AppointmentChangeRequestView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request, pk):
        try:
            appointment = Appointment.objects.get(pk=pk, patient=request.user)
        except Appointment.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        serializer = AppointmentChangeRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        change_request = create_patient_change_request(
            appointment,
            request.user,
            serializer.validated_data,
        )
        return Response(
            AppointmentChangeRequestSerializer(change_request).data,
            status=status.HTTP_201_CREATED,
        )


class WaitingListView(generics.ListCreateAPIView):
    serializer_class = WaitingListSerializer
    permission_classes = [IsAuthenticated, IsPatientUser]
    pagination_class = None

    def get_queryset(self):
        return WaitingListEntry.objects.filter(
            patient=self.request.user,
            is_active=True,
        ).prefetch_related("procedures")

    def perform_create(self, serializer):
        serializer.save(patient=self.request.user)


class WaitingListLeaveView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request, pk):
        try:
            entry = WaitingListEntry.objects.get(
                pk=pk,
                patient=request.user,
                is_active=True,
            )
        except WaitingListEntry.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)
        entry.is_active = False
        entry.save(update_fields=["is_active"])
        return Response({"detail": "Removed from waiting list."})
