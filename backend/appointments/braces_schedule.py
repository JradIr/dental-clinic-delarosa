"""Monthly braces visits and the ₱5,000 initial payment already used by the clinic."""

from datetime import date
from decimal import Decimal

from django.db import transaction

from .models import Appointment

BRACES_SLUG = "braces-orthodontics"
BRACES_INITIAL_PAYMENT = Decimal("5000.00")
BRACES_PLAN_MONTHS = 36
MONTHLY_NOTE = "Braces monthly visit"


def is_braces_procedure(procedure) -> bool:
    slug = (getattr(procedure, "slug", "") or "").strip().lower()
    compact = "".join((getattr(procedure, "name", "") or "").lower().split())
    return slug == BRACES_SLUG or compact == "braces/orthodontics"


def braces_only(procedures) -> bool:
    return bool(procedures) and all(is_braces_procedure(procedure) for procedure in procedures)


def add_months(start: date, months: int):
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    try:
        return date(year, month, start.day)
    except ValueError:
        return None


def _times_overlap(start_a, end_a, start_b, end_b) -> bool:
    return start_a < end_b and end_a > start_b


def slot_is_taken(appointment_date, start_time, end_time, *, exclude_id=None) -> bool:
    rows = Appointment.objects.filter(
        appointment_date=appointment_date,
        status__in=Appointment.ACTIVE_STATUSES,
    )
    if exclude_id:
        rows = rows.exclude(pk=exclude_id)
    return any(
        _times_overlap(start_time, end_time, row.start_time, row.end_time) for row in rows
    )


@transaction.atomic
def attach_braces_schedule(appointment, procedures):
    """Bill ₱5,000 now and reserve the same day each month for 3 years.

    Returns the number of visits on the chart, including the first one.
    A month is skipped only when that calendar day does not exist or the slot is taken.
    """
    if not braces_only(procedures):
        return 0

    billing = getattr(appointment, "billing", None)
    if billing is not None:
        billing.total_amount = BRACES_INITIAL_PAYMENT
        billing.description = "Braces initial payment"
        billing.save(update_fields=["total_amount", "description", "payment_status", "updated_at"])

    braces = [procedure for procedure in procedures if is_braces_procedure(procedure)]
    booked = 1
    for offset in range(1, BRACES_PLAN_MONTHS + 1):
        visit_date = add_months(appointment.appointment_date, offset)
        if visit_date is None:
            continue
        if slot_is_taken(visit_date, appointment.start_time, appointment.end_time):
            continue
        follow_up = Appointment.objects.create(
            patient=appointment.patient,
            dentist=appointment.dentist,
            appointment_date=visit_date,
            start_time=appointment.start_time,
            end_time=appointment.end_time,
            status=Appointment.Status.CONFIRMED,
            booking_type=Appointment.BookingType.PENCIL,
            booking_source=appointment.booking_source,
            total_duration_minutes=appointment.total_duration_minutes,
            total_amount=Decimal("0.00"),
            notes=MONTHLY_NOTE,
        )
        follow_up.procedures.set(braces)
        booked += 1
    return booked
