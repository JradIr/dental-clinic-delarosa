"""Book the same braces slot on one day of each month for three years."""

import calendar
from datetime import date
from decimal import Decimal

from django.db.models import Prefetch

from .models import Appointment, BracesPlan, BracesPlanVisit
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


def is_braces_procedure(procedure) -> bool:
    slug = (procedure.slug or "").strip().lower()
    compact = "".join((procedure.name or "").lower().split())
    return slug == BRACES_SLUG or compact == BRACES_NAME


def braces_procedure_in(procedures):
    for procedure in procedures:
        if is_braces_procedure(procedure):
            return procedure
    return None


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
    visits = BracesPlanVisit.objects.select_related("appointment").order_by("month_offset")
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
    """Reserve each following month. Skip a month only when that chair time is taken."""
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

    rows = []
    for visit in iter_monthly_visits(appointment.appointment_date):
        if visit["offset"] == 0:
            rows.append(
                BracesPlanVisit(
                    plan=plan,
                    month_offset=0,
                    visit_date=visit["date"],
                    status=BracesPlanVisit.Status.BOOKED,
                    appointment=appointment,
                )
            )
            continue

        if visit["date"] is None:
            rows.append(
                BracesPlanVisit(
                    plan=plan,
                    month_offset=visit["offset"],
                    visit_date=None,
                    status=BracesPlanVisit.Status.SKIPPED,
                    skip_reason=(
                        f"{_month_name(visit['year'], visit['month'])} has no "
                        f"day {appointment.appointment_date.day}."
                    ),
                )
            )
            continue

        if slot_is_taken(visit["date"], appointment.start_time, appointment.end_time):
            rows.append(
                BracesPlanVisit(
                    plan=plan,
                    month_offset=visit["offset"],
                    visit_date=visit["date"],
                    status=BracesPlanVisit.Status.SKIPPED,
                    skip_reason=TAKEN_REASON,
                )
            )
            continue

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
        rows.append(
            BracesPlanVisit(
                plan=plan,
                month_offset=visit["offset"],
                visit_date=visit["date"],
                status=BracesPlanVisit.Status.BOOKED,
                appointment=follow,
            )
        )

    BracesPlanVisit.objects.bulk_create(rows)
    return plan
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
