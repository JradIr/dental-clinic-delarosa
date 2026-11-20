"""Book the same braces slot on one day of each month for three years."""

import calendar
from datetime import date
from decimal import Decimal

from django.db.models import Prefetch

from .models import Appointment, AppointmentChangeRequest, BracesPlan, BracesPlanVisit
from .clinic_config import get_manual_closure, weekday_clinic_day
from .services import CHAIR_BLOCKING_STATUSES, _times_overlap, release_expired_unpaid_holds

BRACES_SLUG = "braces-orthodontics"
BRACES_NAME = "braces/orthodontics"
BRACES_INITIAL_PAYMENT = Decimal("5000.00")
# Month 0 is the first visit. Month 36 is the same day three years later.
BRACES_PLAN_MONTHS = 36
SERIES_FIRST = "braces_first"
SERIES_MONTHLY = "braces_monthly"
TAKEN_REASON = "That time is already booked."
MONTHLY_NOTE = "Monthly braces visit reserved with the first booking."
SUNDAY_SKIP_REASON = "Clinic is closed on Sundays."
MAX_ORDINARY_PROCEDURES = 3
ORDINARY_PROCEDURE_LIMIT_MESSAGE = (
    "You can book at most three procedures in one visit."
)
BRACES_ALONE_MESSAGE = (
    "Braces must be booked by itself. Do not add other procedures."
)


def is_braces_procedure(procedure) -> bool:
    slug = (procedure.slug or "").strip().lower()
    compact = "".join((procedure.name or "").lower().split())
    return slug == BRACES_SLUG or compact == BRACES_NAME


def braces_procedure_in(procedures):
    for procedure in procedures:
        if is_braces_procedure(procedure):
            return procedure
    return None


def booking_procedure_selection_error(procedures):
    procedures = list(procedures or [])
    if not procedures:
        return ""
    braces_count = sum(1 for procedure in procedures if is_braces_procedure(procedure))
    if braces_count and len(procedures) > 1:
        return BRACES_ALONE_MESSAGE
    if braces_count == 0 and len(procedures) > MAX_ORDINARY_PROCEDURES:
        return ORDINARY_PROCEDURE_LIMIT_MESSAGE
    return ""


def stored_initial_payment(procedure):
    if procedure.initial_payment is not None:
        return procedure.initial_payment
    if is_braces_procedure(procedure):
        return BRACES_INITIAL_PAYMENT
    return None


def braces_booking_total(procedures, fallback, package=None):
    """Charge the stored initial payment instead of the full orthodontics price."""
    braces = braces_procedure_in(procedures)
    if braces is None or package is not None:
        return fallback
    total = Decimal("0")
    for procedure in procedures:
        if procedure.pk == braces.pk:
            total += stored_initial_payment(braces)
        else:
            total += procedure.price
    return total


def add_months(start: date, months: int):
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    if start.day > calendar.monthrange(year, month)[1]:
        return None, year, month
    return date(year, month, start.day), year, month


def iter_monthly_visits(start: date):
    """Same calendar day from the first visit through three years later, inclusive."""
    visits = []
    for offset in range(BRACES_PLAN_MONTHS + 1):
        visit_date, year, month = add_months(start, offset)
        visits.append(
            {
                "offset": offset,
                "date": visit_date,
                "year": year,
                "month": month,
            }
        )
    return visits


def braces_plan_queryset():
    visits = (
        BracesPlanVisit.objects.select_related("appointment")
        .prefetch_related(
            Prefetch(
                "appointment__change_requests",
                queryset=AppointmentChangeRequest.objects.order_by("-created_at"),
            )
        )
        .order_by("month_offset")
    )
    return BracesPlan.objects.select_related("first_appointment").prefetch_related(
        Prefetch("visits", queryset=visits)
    )


def _month_name(year, month):
    return date(year, month, 1).strftime("%B %Y")


def slot_is_taken(day, start, end) -> bool:
    existing = Appointment.objects.filter(
        appointment_date=day,
        status__in=CHAIR_BLOCKING_STATUSES,
    ).only("start_time", "end_time")
    for booked in existing:
        if _times_overlap(start, end, booked.start_time, booked.end_time):
            return True
    return False


def attach_braces_schedule(appointment, procedures):
    """Hold only the first unpaid visit. Monthly chairs wait for confirmation or payment."""
    braces = braces_procedure_in(procedures)
    if braces is None:
        return None

    release_expired_unpaid_holds()
    plan = BracesPlan.objects.create(
        patient=appointment.patient,
        procedure=braces,
        first_appointment=appointment,
        orthodontics_price=braces.price,
        initial_payment=stored_initial_payment(braces),
    )
    if appointment.series_role != SERIES_FIRST:
        appointment.series_role = SERIES_FIRST
        appointment.save(update_fields=["series_role"])

    BracesPlanVisit.objects.create(
        plan=plan,
        month_offset=0,
        visit_date=appointment.appointment_date,
        status=BracesPlanVisit.Status.BOOKED,
        appointment=appointment,
    )
    return plan


def _monthly_visit_row(plan, appointment, braces, visit):
    if visit["date"] is None:
        return BracesPlanVisit(
            plan=plan,
            month_offset=visit["offset"],
            visit_date=None,
            status=BracesPlanVisit.Status.SKIPPED,
            skip_reason=(
                f"{_month_name(visit['year'], visit['month'])} has no "
                f"day {appointment.appointment_date.day}."
            ),
        )

    if not weekday_clinic_day(visit["date"]):
        return BracesPlanVisit(
            plan=plan,
            month_offset=visit["offset"],
            visit_date=visit["date"],
            status=BracesPlanVisit.Status.SKIPPED,
            skip_reason=SUNDAY_SKIP_REASON,
        )
    closure = get_manual_closure(visit["date"])
    if closure:
        return BracesPlanVisit(
            plan=plan,
            month_offset=visit["offset"],
            visit_date=visit["date"],
            status=BracesPlanVisit.Status.SKIPPED,
            skip_reason=f"Clinic is closed ({closure.reason}).",
        )

    if slot_is_taken(visit["date"], appointment.start_time, appointment.end_time):
        return BracesPlanVisit(
            plan=plan,
            month_offset=visit["offset"],
            visit_date=visit["date"],
            status=BracesPlanVisit.Status.SKIPPED,
            skip_reason=TAKEN_REASON,
        )

    follow = Appointment.objects.create(
        patient=appointment.patient,
        dentist=appointment.dentist,
        appointment_date=visit["date"],
        start_time=appointment.start_time,
        end_time=appointment.end_time,
        status=Appointment.Status.CONFIRMED,
        booking_type=appointment.booking_type,
        booking_source=appointment.booking_source,
        total_duration_minutes=appointment.total_duration_minutes,
        total_amount=Decimal("0"),
        notes=MONTHLY_NOTE,
        series_role=SERIES_MONTHLY,
    )
    follow.procedures.set([braces])
    return BracesPlanVisit(
        plan=plan,
        month_offset=visit["offset"],
        visit_date=visit["date"],
        status=BracesPlanVisit.Status.BOOKED,
        appointment=follow,
    )


def skip_saved_sunday_braces_visits():
    """Cancel Sunday braces visits already stored. Do not move them to another day."""
    sunday_visits = BracesPlanVisit.objects.filter(visit_date__week_day=1).select_related(
        "appointment"
    )
    for visit in sunday_visits:
        appt = visit.appointment
        if appt is not None and appt.status in Appointment.ACTIVE_STATUSES:
            appt.status = Appointment.Status.CANCELLED
            appt.cancellation_reason = Appointment.CancellationReason.OTHER
            appt.cancellation_details = SUNDAY_SKIP_REASON
            appt.cancellation_fee = Decimal("0")
            appt.save(
                update_fields=[
                    "status",
                    "cancellation_reason",
                    "cancellation_details",
                    "cancellation_fee",
                    "updated_at",
                ]
            )
        if visit.status != BracesPlanVisit.Status.SKIPPED or visit.skip_reason != SUNDAY_SKIP_REASON:
            visit.status = BracesPlanVisit.Status.SKIPPED
            visit.skip_reason = SUNDAY_SKIP_REASON
            visit.appointment = None
            visit.save(update_fields=["status", "skip_reason", "appointment"])

    extras = Appointment.objects.filter(
        appointment_date__week_day=1,
        series_role=SERIES_MONTHLY,
        status__in=Appointment.ACTIVE_STATUSES,
    )
    extras.update(
        status=Appointment.Status.CANCELLED,
        cancellation_reason=Appointment.CancellationReason.OTHER,
        cancellation_details=SUNDAY_SKIP_REASON,
        cancellation_fee=Decimal("0"),
    )


def activate_braces_monthly_schedule(appointment):
    """Book remaining monthly visits after the first visit is confirmed or paid."""
    plan = BracesPlan.objects.filter(first_appointment=appointment).first()
    if plan is None:
        return None
    if plan.visits.filter(month_offset__gt=0).exists():
        return None

    release_expired_unpaid_holds()
    braces = plan.procedure
    rows = [
        _monthly_visit_row(plan, appointment, braces, visit)
        for visit in iter_monthly_visits(appointment.appointment_date)
        if visit["offset"] > 0
    ]
    BracesPlanVisit.objects.bulk_create(rows)
    return plan


def cancel_entire_braces_plan(plan, *, staff_user, reason):
    """Cancel remaining active visits on an existing plan. Does not rebuild or delete it."""
    from django.utils import timezone
    from rest_framework.exceptions import ValidationError

    from billing.services import apply_cancellation_billing

    reason = (reason or "").strip()
    if not reason:
        raise ValidationError({"reason": "Enter the reason the patient gave."})
    skip_reason = reason[:255]
    cancelled_ids = []

    visits = list(
        plan.visits.select_related("appointment").prefetch_related(
            "appointment__change_requests"
        )
    )
    for visit in visits:
        appointment = visit.appointment
        if appointment is None:
            continue
        if appointment.status not in Appointment.ACTIVE_STATUSES:
            continue

        pending = appointment.get_pending_change_request()
        if pending is not None:
            pending.status = AppointmentChangeRequest.Status.CONFIRMED
            pending.reviewed_by = staff_user
            pending.reviewed_at = timezone.now()
            pending.save(
                update_fields=["status", "reviewed_by", "reviewed_at"]
            )

        appointment.status = Appointment.Status.CANCELLED
        appointment.cancellation_fee = Decimal("0")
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
        if visit.status == BracesPlanVisit.Status.BOOKED:
            visit.status = BracesPlanVisit.Status.SKIPPED
            visit.skip_reason = skip_reason
            visit.save(update_fields=["status", "skip_reason"])
        apply_cancellation_billing(appointment, Decimal("0"))
        cancelled_ids.append(appointment.pk)

    if not cancelled_ids:
        raise ValidationError(
            {"detail": "This plan has no remaining visits to cancel."}
        )

    from notifications.services import notify_braces_plan_cancelled

    notify_braces_plan_cancelled(plan, reason, len(cancelled_ids))
    return cancelled_ids
