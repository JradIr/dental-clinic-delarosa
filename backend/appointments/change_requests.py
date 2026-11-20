from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from notifications.services import (
    notify_appointment_cancelled,
    notify_appointment_change_declined,
    notify_appointment_change_requested,
    notify_appointment_change_rescheduled,
    notify_staff_visit_cancelled,
    notify_waiting_list_for_freed_slot,
)

from .braces_schedule import SERIES_FIRST, SERIES_MONTHLY
from .models import Appointment, AppointmentChangeRequest, BracesPlanVisit
from .serializers import AppointmentRescheduleSerializer

OPEN_REQUEST_MESSAGE = "This visit already has a request waiting for the clinic."
BRACES_REQUEST_ONLY_MESSAGE = (
    "This braces visit stays booked until the clinic reviews a cancel or reschedule request."
)
NOT_BRACES_VISIT_MESSAGE = "Only a confirmed braces visit can use this request."
NO_OPEN_REQUEST_MESSAGE = "There is no open request on this visit."


def is_confirmed_braces_visit(appointment):
    return (
        appointment.series_role in (SERIES_FIRST, SERIES_MONTHLY)
        and appointment.status == Appointment.Status.CONFIRMED
    )


def _pending_request(appointment):
    return appointment.get_pending_change_request()


def create_patient_change_request(appointment, patient, data):
    if not is_confirmed_braces_visit(appointment):
        raise ValidationError({"detail": NOT_BRACES_VISIT_MESSAGE})
    if _pending_request(appointment) is not None:
        raise ValidationError({"detail": OPEN_REQUEST_MESSAGE})

    request_type = data["request_type"]
    reason = (data.get("reason") or "").strip()
    if not reason:
        raise ValidationError({"reason": "Enter a reason."})

    requested_date = data.get("requested_date")
    requested_start = data.get("requested_start_time")
    if request_type == AppointmentChangeRequest.RequestType.RESCHEDULE:
        serializer = AppointmentRescheduleSerializer(
            data={
                "appointment_date": requested_date,
                "start_time": requested_start,
            },
            context={
                "appointment": appointment,
                "enforce_ordinary_booking_window": False,
                "require_reschedule_reason": False,
            },
        )
        serializer.is_valid(raise_exception=True)
        requested_date = serializer.validated_data["appointment_date"]
        requested_start = serializer.validated_data["start_time"]
    elif request_type != AppointmentChangeRequest.RequestType.CANCEL:
        raise ValidationError({"request_type": "Choose Cancel or Reschedule."})
    else:
        requested_date = None
        requested_start = None

    change_request = AppointmentChangeRequest.objects.create(
        appointment=appointment,
        requested_by=patient,
        request_type=request_type,
        reason=reason,
        requested_date=requested_date,
        requested_start_time=requested_start,
    )
    notify_appointment_change_requested(change_request)
    return change_request


def _mark_reviewed(change_request, staff_user, status):
    change_request.status = status
    change_request.reviewed_by = staff_user
    change_request.reviewed_at = timezone.now()
    change_request.save(
        update_fields=["status", "reviewed_by", "reviewed_at"]
    )


def _cancel_one_braces_visit(appointment, reason):
    appointment.status = Appointment.Status.CANCELLED
    appointment.cancellation_fee = 0
    appointment.cancellation_reason = Appointment.CancellationReason.OTHER
    appointment.cancellation_details = reason
    appointment.save(
        update_fields=[
            "status",
            "cancellation_fee",
            "cancellation_reason",
            "cancellation_details",
            "updated_at",
        ]
    )
    BracesPlanVisit.objects.filter(
        appointment=appointment,
        status=BracesPlanVisit.Status.BOOKED,
    ).update(
        status=BracesPlanVisit.Status.SKIPPED,
        skip_reason=(reason or "Cancelled at patient request")[:255],
    )
    from billing.services import apply_cancellation_billing

    apply_cancellation_billing(appointment, 0)
    notify_appointment_cancelled(appointment, 0)
    notify_staff_visit_cancelled(appointment, 0)
    procedure_ids = list(appointment.procedures.values_list("id", flat=True))
    notify_waiting_list_for_freed_slot(
        appointment.appointment_date,
        procedure_ids,
        start_time=appointment.start_time,
        exclude_patient=appointment.patient,
    )


def confirm_change_request(appointment, staff_user):
    change_request = _pending_request(appointment)
    if change_request is None:
        raise ValidationError({"detail": NO_OPEN_REQUEST_MESSAGE})
    if appointment.status != Appointment.Status.CONFIRMED:
        raise ValidationError({"detail": "This visit is no longer booked."})

    with transaction.atomic():
        if change_request.request_type == AppointmentChangeRequest.RequestType.CANCEL:
            _cancel_one_braces_visit(appointment, change_request.reason)
        else:
            previous_when = (
                f"{appointment.appointment_date} at "
                f"{appointment.start_time.strftime('%I:%M %p')}"
            )
            serializer = AppointmentRescheduleSerializer(
                data={
                    "appointment_date": change_request.requested_date,
                    "start_time": change_request.requested_start_time,
                },
                context={
                    "appointment": appointment,
                    "enforce_ordinary_booking_window": False,
                    "require_reschedule_reason": False,
                },
            )
            serializer.is_valid(raise_exception=True)
            serializer.save_reschedule(appointment)
            appointment.refresh_from_db()
            notify_appointment_change_rescheduled(appointment, previous_when)
        _mark_reviewed(
            change_request,
            staff_user,
            AppointmentChangeRequest.Status.CONFIRMED,
        )
    return change_request


def decline_change_request(appointment, staff_user):
    change_request = _pending_request(appointment)
    if change_request is None:
        raise ValidationError({"detail": NO_OPEN_REQUEST_MESSAGE})
    with transaction.atomic():
        _mark_reviewed(
            change_request,
            staff_user,
            AppointmentChangeRequest.Status.DECLINED,
        )
    notify_appointment_change_declined(change_request)
    return change_request
