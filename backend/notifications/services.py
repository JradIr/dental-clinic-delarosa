import logging

from users.email_utils import send_clinic_email

from .sms_utils import send_clinic_sms
from .email_templates import (
    build_appointment_cancelled_email,
    build_appointment_confirmed_email,
    build_appointment_reminder_email,
    build_follow_up_reminder_email,
    build_waiting_list_slot_email,
)
from .models import Notification

logger = logging.getLogger(__name__)


def create_notification(user, notification_type, title, message, appointment=None):
    return Notification.objects.create(
        user=user,
        notification_type=notification_type,
        title=title,
        message=message,
        appointment=appointment,
    )


def _try_send_email(recipient, subject, text_body):
    if not recipient:
        return
    sent, error = send_clinic_email(
        subject=subject,
        text_body=text_body,
        recipient=recipient,
    )
    if not sent:
        logger.warning("Email not sent to %s: %s", recipient, error)


def _try_send_sms(phone, message):
    if not phone:
        return
    sent, error = send_clinic_sms(phone, message)
    if not sent:
        logger.warning("SMS not sent to %s: %s", phone, error)


def _sms_date(value):
    if hasattr(value, "strftime"):
        return value.strftime("%d %b")
    return str(value)


def _sms_time(value):
    if hasattr(value, "strftime"):
        return value.strftime("%I:%M %p").lstrip("0")
    return str(value)


def _appointment_confirmed_sms(appointment):
    return (
        f"Barnabas Dental: Your appointment on {_sms_date(appointment.appointment_date)} "
        f"at {_sms_time(appointment.start_time)} is confirmed. "
        "Please arrive 15 minutes early. Thank you."
    )


def _visit_when(appointment):
    return (
        f"{appointment.appointment_date} at "
        f"{appointment.start_time.strftime('%I:%M %p')}"
    )


def _as_clock(value):
    from datetime import datetime, time as time_cls

    if value is None or value == "":
        return None
    if isinstance(value, time_cls):
        return time_cls(value.hour, value.minute, value.second)
    if isinstance(value, str):
        raw = value.strip()
        for fmt in ("%H:%M:%S", "%H:%M"):
            try:
                return datetime.strptime(raw, fmt).time()
            except ValueError:
                continue
    return value


def _matching_waiting_list_entries(
    appointment_date, procedure_ids=None, start_time=None, *, exclude_patient=None
):
    from appointments.models import WaitingListEntry

    freed_ids = set(procedure_ids or [])
    freed_start = _as_clock(start_time)
    if appointment_date is None or not freed_ids or freed_start is None:
        return []

    exclude_id = getattr(exclude_patient, "pk", exclude_patient)
    entries = []

    qs = WaitingListEntry.objects.filter(
        is_active=True,
        preferred_date=appointment_date,
    ).prefetch_related("procedures")
    if exclude_id is not None:
        qs = qs.exclude(patient_id=exclude_id)

    for entry in qs:
        if _as_clock(entry.preferred_start_time) != freed_start:
            continue
        entry_ids = set(entry.procedures.values_list("id", flat=True))
        if not entry_ids.intersection(freed_ids):
            continue
        entries.append(entry)

    return sorted(entries, key=lambda e: e.created_at)


def notify_waiting_list_for_freed_slot(
    appointment_date, procedure_ids=None, start_time=None, *, exclude_patient=None
):
    """Recommend and notify the first matching waiting-list patient when a slot opens."""
    from appointments.models import WaitingListEntry

    matches = _matching_waiting_list_entries(
        appointment_date,
        procedure_ids,
        start_time=start_time,
        exclude_patient=exclude_patient,
    )
    freed_start = _as_clock(start_time)
    match_ids = {entry.pk for entry in matches}

    if appointment_date is not None and freed_start is not None:
        stale = WaitingListEntry.objects.filter(
            is_active=True,
            suggested_for_date=appointment_date,
            preferred_date=appointment_date,
        ).exclude(pk__in=match_ids)
        stale_ids = [
            entry.pk
            for entry in stale
            if _as_clock(entry.preferred_start_time) == freed_start
        ]
        if stale_ids:
            WaitingListEntry.objects.filter(pk__in=stale_ids).update(
                suggested_for_date=None
            )

    top_entry = next(
        (
            entry
            for entry in matches
            if entry.suggested_for_date != appointment_date
        ),
        None,
    )
    if top_entry is None:
        return

    top_entry.suggested_for_date = appointment_date
    top_entry.save(update_fields=["suggested_for_date"])
    notify_waiting_list_slot(top_entry, appointment_date, start_time=start_time)


def _notify_users(users, *, notification_type, title, message, appointment=None):
    seen = set()
    for user in users:
        if user is None or user.pk in seen:
            continue
        if getattr(user, "deleted_at", None) or not getattr(user, "is_active", True):
            continue
        seen.add(user.pk)
        create_notification(
            user=user,
            notification_type=notification_type,
            title=title,
            message=message,
            appointment=appointment,
        )


def _staff_recipients(appointment):
    return _patient_and_staff(appointment)[1:]


def _patient_and_staff(appointment):
    from users.models import User

    users = [appointment.patient]
    staff_ids = set(_front_desk_staff_users().values_list("id", flat=True))
    if appointment.dentist_id:
        staff_ids.add(appointment.dentist_id)
    users.extend(
        User.objects.filter(pk__in=staff_ids, deleted_at__isnull=True, is_active=True)
    )
    return users


def notify_appointment_confirmed(appointment):
    message = (
        f"Your appointment on {appointment.appointment_date} "
        f"at {appointment.start_time.strftime('%I:%M %p')} is confirmed."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
        title="Appointment confirmed",
        message=message,
        appointment=appointment,
    )
    subject, text_body = build_appointment_confirmed_email(appointment)
    _try_send_email(appointment.patient.email, subject, text_body)
    _try_send_sms(appointment.patient.phone, _appointment_confirmed_sms(appointment))
    patient_name = appointment.patient.full_name or appointment.patient.email
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
        title="Appointment confirmed",
        message=f"{patient_name} is confirmed for {_visit_when(appointment)}.",
        appointment=appointment,
    )


def notify_braces_booked(appointment, visit_count):
    when = _visit_when(appointment)
    if visit_count <= 1:
        patient_message = (
            f"Your first braces visit is reserved for {when}. "
            "Monthly visits are booked after this visit is confirmed "
            "or the initial payment is approved."
        )
    else:
        patient_message = (
            f"Your braces visits are booked starting {when}. "
            f"{visit_count} visits are reserved, including the same day each month."
        )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
        title="Braces visits booked",
        message=patient_message,
        appointment=appointment,
    )
    _try_send_email(appointment.patient.email, "Barnabas Dental — braces visits booked", patient_message)
    patient_name = appointment.patient.full_name or appointment.patient.email
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
        title="Braces visits booked",
        message=(
            f"{patient_name} booked braces starting {when}. "
            f"{visit_count} visit(s) are reserved."
        ),
        appointment=appointment,
    )


def notify_cash_payment_recorded(billing):
    appointment = billing.appointment
    amount = billing.amount_paid
    patient = billing.patient
    patient_message = f"Your cash payment of ₱{amount} was recorded."
    create_notification(
        user=patient,
        notification_type=Notification.Type.PAYMENT_APPROVED,
        title="Cash payment recorded",
        message=patient_message,
        appointment=appointment,
    )
    _try_send_email(patient.email, "Barnabas Dental — cash payment recorded", patient_message)
    if appointment is None:
        return
    patient_name = patient.full_name or patient.email
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.PAYMENT_APPROVED,
        title="Cash payment recorded",
        message=f"Cash payment of ₱{amount} for {patient_name} was recorded.",
        appointment=appointment,
    )


def format_cancellation_summary(appointment):
    return appointment.get_cancellation_summary()


def notify_appointment_cancelled(appointment, fee=0):
    fee_msg = f" A cancellation fee of ₱{fee} applies." if fee else ""
    reason_msg = format_cancellation_summary(appointment)
    reason_line = f" Reason: {reason_msg}." if reason_msg else ""
    message = (
        f"Your appointment on {appointment.appointment_date} "
        f"at {appointment.start_time.strftime('%I:%M %p')} was cancelled.{reason_line}{fee_msg}"
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Appointment cancelled",
        message=message,
        appointment=appointment,
    )
    subject, text_body = build_appointment_cancelled_email(appointment, fee)
    _try_send_email(appointment.patient.email, subject, text_body)
    _try_send_sms(
        appointment.patient.phone,
        (
            f"Barnabas Dental: Your appointment on {_sms_date(appointment.appointment_date)} "
            f"at {_sms_time(appointment.start_time)} has been cancelled. "
            "Please book again if you still need a visit. Thank you."
        ),
    )


def notify_staff_visit_cancelled(appointment, fee=0):
    """In-app bell for reception, admin, and the assigned dentist after staff cancel."""
    patient_name = appointment.patient.full_name or appointment.patient.email
    reason_msg = format_cancellation_summary(appointment)
    reason_line = f" Reason: {reason_msg}." if reason_msg else ""
    fee_line = f" Cancellation fee: ₱{fee}." if fee else ""
    message = (
        f"{patient_name}'s appointment on {_visit_when(appointment)} "
        f"was cancelled.{reason_line}{fee_line}"
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Appointment cancelled",
        message=message,
        appointment=appointment,
    )


def notify_cash_not_confirmed(appointment):
    """In-app bells when cash was not confirmed before the visit. No email or SMS."""
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Cash was not confirmed",
        message=(
            f"Your cash visit on {when} was cancelled because cash was not "
            "confirmed before the appointment start time."
        ),
        appointment=appointment,
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Cash was not confirmed",
        message=(
            f"{patient_name}'s cash visit on {when} was cancelled. "
            "Cash was not confirmed before the visit."
        ),
        appointment=appointment,
    )


def notify_unpaid_hold_expired(appointment):
    """In-app bells when a GCash unpaid hold expires. Does not send email or SMS."""
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Unpaid hold expired",
        message=(
            f"Your unpaid booking on {when} expired and was cancelled."
        ),
        appointment=appointment,
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Unpaid hold expired",
        message=f"{patient_name}'s unpaid booking on {when} expired.",
        appointment=appointment,
    )


def _front_desk_staff_users():
    from users.models import Role, User

    return User.objects.filter(
        deleted_at__isnull=True,
        is_active=True,
        user_roles__role__slug__in=[Role.ADMIN, Role.RECEPTIONIST],
    ).distinct()


def notify_staff_patient_cancelled(appointment, fee=0):
    """Alert reception/admin (and assigned dentist) when a patient cancels online."""
    from users.models import User

    patient_name = (
        appointment.patient.full_name or appointment.patient.email
    )
    reason_msg = format_cancellation_summary(appointment)
    reason_line = f" Reason: {reason_msg}." if reason_msg else ""
    fee_line = f" Cancellation fee: ₱{fee}." if fee else ""
    when = (
        f"{appointment.appointment_date} at "
        f"{appointment.start_time.strftime('%I:%M %p')}"
    )
    message = (
        f"{patient_name} cancelled their appointment on {when}.{reason_line}{fee_line}"
    )

    recipient_ids = set(_front_desk_staff_users().values_list("id", flat=True))
    if appointment.dentist_id:
        recipient_ids.add(appointment.dentist_id)

    for user_id in recipient_ids:
        try:
            staff_user = User.objects.get(pk=user_id, deleted_at__isnull=True, is_active=True)
        except User.DoesNotExist:
            continue
        create_notification(
            user=staff_user,
            notification_type=Notification.Type.PATIENT_CANCELLED,
            title="Patient cancelled appointment",
            message=message,
            appointment=appointment,
        )


def notify_waiting_list_slot(entry, appointment_date, start_time=None):
    clock = _as_clock(start_time)
    when = str(appointment_date)
    if clock:
        when = f"{appointment_date} at {clock.strftime('%I:%M %p').lstrip('0')}"
    message = f"A slot opened on {when}. Book now before it is taken."
    create_notification(
        user=entry.patient,
        notification_type=Notification.Type.WAITING_LIST_SLOT,
        title="Slot available",
        message=message,
    )
    subject, text_body = build_waiting_list_slot_email(appointment_date, start_time=clock)
    _try_send_email(entry.patient.email, subject, text_body)
    sms_when = _sms_date(appointment_date)
    if clock:
        sms_when = f"{sms_when} at {_sms_time(clock)}"
    _try_send_sms(
        entry.patient.phone,
        (
            f"Barnabas Dental: A schedule opening is available on {sms_when}. "
            "Please book in the patient portal if you still need a visit. Thank you."
        ),
    )


def notify_appointment_reminder(appointment):
    """Write the 24-hour patient bell even if the reminder email fails."""
    message = (
        f"Reminder: you have an appointment tomorrow "
        f"({appointment.appointment_date}) at "
        f"{appointment.start_time.strftime('%I:%M %p')}."
    )
    subject, text_body = build_appointment_reminder_email(appointment)
    recipient = (getattr(appointment.patient, "email", "") or "").strip()
    email_ok = True
    if recipient:
        sent, error = send_clinic_email(
            subject=subject,
            text_body=text_body,
            recipient=recipient,
        )
        if not sent:
            email_ok = False
            logger.warning(
                "Appointment reminder email not sent for appointment %s to %s: %s",
                appointment.pk,
                recipient,
                error,
            )

    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_REMINDER,
        title="Appointment reminder",
        message=message,
        appointment=appointment,
    )
    if email_ok:
        _try_send_sms(
            appointment.patient.phone,
            (
                f"Barnabas Dental: Reminder — you have an appointment tomorrow, "
                f"{_sms_date(appointment.appointment_date)} at {_sms_time(appointment.start_time)}. "
                "Please arrive 15 minutes early. Thank you."
            ),
        )
    return True


def notify_follow_up_reminder(appointment):
    message = (
        f"Follow-up: please contact the clinic if you need another visit "
        f"after your appointment on {appointment.appointment_date}."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.FOLLOW_UP_REMINDER,
        title="Follow-up reminder",
        message=message,
        appointment=appointment,
    )
    subject, text_body = build_follow_up_reminder_email(appointment)
    _try_send_email(appointment.patient.email, subject, text_body)


def notify_payment_approved(submission, billing):
    ref = submission.reference_number
    message = (
        f"Your GCash payment of ₱{submission.amount} (ref: {ref}) was verified. "
        f"Remaining balance: ₱{billing.balance}."
    )
    appointment = billing.appointment
    create_notification(
        user=submission.patient,
        notification_type=Notification.Type.PAYMENT_APPROVED,
        title="Payment approved",
        message=message,
        appointment=appointment,
    )
    _try_send_email(
        submission.patient.email,
        "Barnabas Dental — payment approved",
        message,
    )
    if appointment is not None:
        patient_name = submission.patient.full_name or submission.patient.email
        _notify_users(
            _staff_recipients(appointment),
            notification_type=Notification.Type.PAYMENT_APPROVED,
            title="Payment approved",
            message=(
                f"GCash payment of ₱{submission.amount} for {patient_name} was verified."
            ),
            appointment=appointment,
        )


def notify_cash_pencil_booking(appointment):
    """Tell the patient and staff that a cash visit is waiting to be confirmed."""
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    patient_message = (
        f"Your cash booking on {when} is a pencil hold. "
        "It stays on hold until a receptionist or dentist confirms the cash."
    )
    staff_message = (
        f"{patient_name} booked a cash visit on {when}. "
        "It stays a pencil hold until cash is confirmed."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.CASH_BOOKING,
        title="Cash booking on hold",
        message=patient_message,
        appointment=appointment,
    )
    _try_send_email(appointment.patient.email, "Barnabas Dental — cash booking on hold", patient_message)
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.CASH_BOOKING,
        title="Cash booking on hold",
        message=staff_message,
        appointment=appointment,
    )


def notify_gcash_pencil_booking(appointment):
    """In-app bells for a GCash pencil hold. Does not send email or SMS."""
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.GCASH_BOOKING,
        title="GCash booking on hold",
        message=(
            f"Your GCash booking on {when} is a pencil hold. "
            "Complete GCash payment to keep this slot."
        ),
        appointment=appointment,
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.GCASH_BOOKING,
        title="GCash booking on hold",
        message=(
            f"{patient_name} booked a GCash visit on {when}. "
            "It expires if payment is not verified."
        ),
        appointment=appointment,
    )


def notify_cash_confirmed(appointment):
    """Tell the patient and staff that cash was confirmed and the visit is confirmed."""
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    patient_message = f"Your cash payment for the visit on {when} is confirmed."
    staff_message = f"Cash was confirmed for {patient_name} on {when}."
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.CASH_CONFIRMED,
        title="Cash confirmed",
        message=patient_message,
        appointment=appointment,
    )
    _try_send_email(appointment.patient.email, "Barnabas Dental — cash confirmed", patient_message)
    _try_send_sms(appointment.patient.phone, _appointment_confirmed_sms(appointment))
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.CASH_CONFIRMED,
        title="Cash confirmed",
        message=staff_message,
        appointment=appointment,
    )


def notify_cancellation_rejected(appointment):
    """Tell the patient and staff that a cancellation inside the window was refused."""
    from appointments.clinic_config import get_cancellation_window_hours

    hours = get_cancellation_window_hours()
    when = _visit_when(appointment)
    patient_name = appointment.patient.full_name or appointment.patient.email
    patient_message = (
        f"Your cancellation for {when} was not accepted. "
        f"You can cancel only when the appointment is at least {hours} hours away."
    )
    staff_message = (
        f"{patient_name} tried to cancel the visit on {when} inside {hours} hours. "
        "The cancellation was rejected."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.CANCELLATION_REJECTED,
        title="Cancellation not accepted",
        message=patient_message,
        appointment=appointment,
    )
    _try_send_email(
        appointment.patient.email,
        "Barnabas Dental — cancellation not accepted",
        patient_message,
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.CANCELLATION_REJECTED,
        title="Cancellation not accepted",
        message=staff_message,
        appointment=appointment,
    )


def notify_payment_rejected(submission, reason="", *, appointment_cancelled=False):
    ref = submission.reference_number
    reason_text = f" Staff comment: {reason}" if reason else ""
    appointment = submission.billing_record.appointment
    schedule_text = ""
    if appointment_cancelled and appointment:
        schedule_text = (
            f" Your appointment on {appointment.appointment_date} "
            f"at {appointment.start_time.strftime('%I:%M %p')} was cancelled."
            " You may book a new slot if you still need a visit."
        )
    elif (
        appointment
        and appointment.status in appointment.ACTIVE_STATUSES
    ):
        schedule_text = (
            " Your appointment is still scheduled."
            " Please submit a corrected payment proof or contact the clinic."
        )
    message = (
        f"Your GCash payment proof (ref: {ref}, ₱{submission.amount}) was not accepted."
        f"{reason_text}{schedule_text}"
    )
    create_notification(
        user=submission.patient,
        notification_type=Notification.Type.PAYMENT_REJECTED,
        title="Payment not accepted",
        message=message,
        appointment=appointment,
    )
    _try_send_email(
        submission.patient.email,
        "Barnabas Dental — payment not accepted",
        message,
    )


def notify_appointment_change_requested(change_request):
    appointment = change_request.appointment
    patient_name = appointment.patient.full_name or appointment.patient.email
    when = _visit_when(appointment)
    kind = "cancel" if change_request.request_type == "cancel" else "reschedule"
    extra = ""
    if change_request.request_type == "reschedule" and change_request.requested_date:
        extra = (
            f" Requested slot: {change_request.requested_date} at "
            f"{change_request.requested_start_time.strftime('%I:%M %p')}."
        )
    staff_message = (
        f"{patient_name} asked to {kind} the braces visit on {when}. "
        f"Reason: {change_request.reason}.{extra} "
        "The original visit is still booked."
    )
    _notify_users(
        _staff_recipients(appointment),
        notification_type=Notification.Type.APPOINTMENT_CHANGE_REQUESTED,
        title="Braces visit request",
        message=staff_message,
        appointment=appointment,
    )


def notify_appointment_change_declined(change_request):
    appointment = change_request.appointment
    when = _visit_when(appointment)
    kind = "cancellation" if change_request.request_type == "cancel" else "reschedule"
    message = (
        f"The clinic did not approve your {kind} request for {when}. "
        "Your braces visit stays on the original date and time."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CHANGE_DECLINED,
        title="Braces visit request declined",
        message=message,
        appointment=appointment,
    )
    _try_send_email(
        appointment.patient.email,
        "Barnabas Dental — visit request declined",
        message,
    )


def notify_braces_plan_cancelled(plan, reason, cancelled_count):
    patient = plan.patient
    reason_line = f" Reason: {reason}." if reason else ""
    visit_word = "visit" if cancelled_count == 1 else "visits"
    patient_message = (
        f"Your braces plan was cancelled. {cancelled_count} remaining "
        f"{visit_word} were released.{reason_line}"
    )
    create_notification(
        user=patient,
        notification_type=Notification.Type.APPOINTMENT_CANCELLED,
        title="Braces plan cancelled",
        message=patient_message,
        appointment=plan.first_appointment,
    )
    _try_send_email(
        patient.email,
        "Barnabas Dental — braces plan cancelled",
        patient_message,
    )
    _try_send_sms(
        patient.phone,
        (
            "Barnabas Dental: Your braces plan was cancelled. "
            "Remaining visits were released. Thank you."
        ),
    )
    patient_name = patient.full_name or patient.email
    if plan.first_appointment_id:
        _notify_users(
            _staff_recipients(plan.first_appointment),
            notification_type=Notification.Type.APPOINTMENT_CANCELLED,
            title="Braces plan cancelled",
            message=(
                f"{patient_name}'s braces plan was cancelled. "
                f"{cancelled_count} remaining {visit_word} were released.{reason_line}"
            ),
            appointment=plan.first_appointment,
        )


def notify_appointment_change_rescheduled(appointment, previous_when):
    when = _visit_when(appointment)
    message = (
        f"Your braces visit was moved from {previous_when} to {when}. "
        "Other months in your plan are unchanged."
    )
    create_notification(
        user=appointment.patient,
        notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
        title="Braces visit rescheduled",
        message=message,
        appointment=appointment,
    )
    _try_send_email(
        appointment.patient.email,
        "Barnabas Dental — braces visit rescheduled",
        message,
    )


def reminder_already_sent(appointment, notification_type):
    return Notification.objects.filter(
        appointment=appointment,
        notification_type=notification_type,
    ).exists()
