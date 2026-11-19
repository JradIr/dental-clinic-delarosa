import calendar
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from users.models import Role

from .clinic_config import (
    get_cancellation_window_hours,
    get_clinic_close_time,
    get_clinic_open_time,
    get_lunch_end_time,
    get_lunch_start_time,
    get_manual_closure,
    get_max_daily_patients,
    get_no_show_fee,
    is_clinic_open_day,
    unpaid_hold_expires_at,
    weekday_clinic_day,
)
from .durations import SLOT_GRID_MINUTES, scheduled_duration_minutes
from .models import Appointment, Procedure, WaitingListEntry

SLOT_INTERVAL_MINUTES = SLOT_GRID_MINUTES
COMPLETION_GRACE_MINUTES = 30
WAITING_LIST_SAME_SLOT_CAP = 3
WAITING_LIST_SLOT_FULL_MESSAGE = (
    "This date and start time already have 3 patients waiting. "
    "Choose another date or time."
)

ACTIVE_STATUSES = Appointment.ACTIVE_STATUSES
CHAIR_BLOCKING_STATUSES = (
    Appointment.Status.PENDING,
    Appointment.Status.PENCIL_BOOKED,
    Appointment.Status.CONFIRMED,
)
COMPLETABLE_STATUSES = (
    Appointment.Status.CONFIRMED,
    Appointment.Status.PENCIL_BOOKED,
)

ACTIVE_PENCIL_CAP_MESSAGE = (
    "You already have a pending pencil booking. "
    "You can book again once this appointment is confirmed, "
    "or cancel it to book a different appointment."
)
PHONE_HOLD_CAP_MESSAGE = "This number already has a visit on hold."


def expire_stale_pencils_for_patient(patient) -> int:
    """Cancel this patient's unpaid holds that are past the window or the slot time."""
    return len(release_expired_unpaid_holds(patient=patient))


def patient_has_active_pencil(patient, *, lock: bool = False) -> bool:
    """True if the patient still has a non-expired pencil_booked appointment."""
    release_expired_unpaid_holds(patient=patient)
    qs = Appointment.objects.filter(
        patient=patient,
        status=Appointment.Status.PENCIL_BOOKED,
    )
    if lock:
        qs = qs.select_for_update()
    return qs.exists()


def check_patient_can_book_online(patient, *, lock: bool = False) -> str | None:
    """
    Block a second unpaid pencil hold. Confirmed or other future visits do not
    block another booking. Staff callers should skip this check.
    """
    expire_stale_pencils_for_patient(patient)
    qs = Appointment.objects.filter(
        patient=patient,
        status=Appointment.Status.PENCIL_BOOKED,
    )
    if lock:
        if qs.select_for_update().exists():
            return ACTIVE_PENCIL_CAP_MESSAGE
        return None
    if qs.exists():
        return ACTIVE_PENCIL_CAP_MESSAGE
    return None


def check_phone_has_unpaid_online_hold(phone) -> str | None:
    """Block a second unpaid online hold for this mobile, including other accounts."""
    from users.phone_utils import normalize_ph_mobile

    try:
        target = normalize_ph_mobile(phone)
    except ValueError:
        return None
    if not target:
        return None

    holds = Appointment.objects.filter(
        booking_source=Appointment.BookingSource.ONLINE,
        status__in=(
            Appointment.Status.PENDING,
            Appointment.Status.PENCIL_BOOKED,
        ),
    ).select_related("patient")
    for hold in holds.iterator():
        if _unpaid_hold_amount_paid(hold) > 0:
            continue
        try:
            other = normalize_ph_mobile(hold.patient.phone)
        except ValueError:
            continue
        if other == target:
            return PHONE_HOLD_CAP_MESSAGE
    return None


def is_clinic_day(d: date) -> bool:
    return is_clinic_open_day(d)


def clinic_unavailable_message(d: date):
    if not weekday_clinic_day(d):
        return "Clinic is open Mon–Sat only."
    closure = get_manual_closure(d)
    if closure:
        return f"Clinic is closed this day ({closure.reason})."
    return None


def user_can_manage_clinic_closures(user) -> bool:
    if user is None:
        return False
    if getattr(user, "is_superuser", False):
        return True
    slugs = set(user.user_roles.values_list("role__slug", flat=True))
    return Role.ADMIN in slugs or Role.DENTIST in slugs


ORDINARY_BOOKING_MONTHS = 3


def add_calendar_months_clamped(start: date, months: int) -> date:
    """Same calendar day N months later, or the last day of that month if needed."""
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    day = min(start.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def last_ordinary_bookable_date(today=None) -> date:
    today = today or timezone.localdate()
    return add_calendar_months_clamped(today, ORDINARY_BOOKING_MONTHS)


def ordinary_booking_window_message(value, today=None):
    last = last_ordinary_bookable_date(today)
    if value > last:
        return (
            "Choose a date within 3 months from today. "
            f"The last bookable day is {last.isoformat()}."
        )
    return None


def user_must_stay_in_ordinary_booking_window(user) -> bool:
    if user is None:
        return False
    if getattr(user, "is_superuser", False) or getattr(user, "is_clinic_staff", False):
        return False
    return True


def _to_datetime(d: date, t: time) -> datetime:
    return timezone.make_aware(datetime.combine(d, t))


def _overlaps_lunch(start: time, end: time) -> bool:
    lunch_start = get_lunch_start_time()
    lunch_end = get_lunch_end_time()
    return start < lunch_end and end > lunch_start


def _as_clock(value):
    if value is None or value == "":
        return None
    if isinstance(value, time):
        return time(value.hour, value.minute, value.second)
    if isinstance(value, str):
        raw = value.strip()
        for fmt in ("%H:%M:%S", "%H:%M"):
            try:
                return datetime.strptime(raw, fmt).time()
            except ValueError:
                continue
    return value


def count_active_waiting_for_slot(preferred_date, preferred_start, *, exclude_pk=None):
    wanted = _as_clock(preferred_start)
    if preferred_date is None or wanted is None:
        return 0
    qs = WaitingListEntry.objects.filter(
        is_active=True,
        preferred_date=preferred_date,
    )
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)
    return sum(
        1
        for start in qs.values_list("preferred_start_time", flat=True)
        if _as_clock(start) == wanted
    )


def _times_overlap(start_a: time, end_a: time, start_b: time, end_b: time) -> bool:
    """True when two visits share any minute of the chair.

    A visit that ends at the same minute the next one starts does not overlap.
    """
    start_a = _as_clock(start_a)
    end_a = _as_clock(end_a)
    start_b = _as_clock(start_b)
    end_b = _as_clock(end_b)
    return start_a < end_b and end_a > start_b


class SlotUnavailableError(Exception):
    def __init__(self, field, message):
        self.field = field
        self.message = message
        super().__init__(message)


def _local_now(now=None):
    return timezone.localtime(now or timezone.now())


def unpaid_hold_slot_has_passed(appointment, now=None) -> bool:
    """True once the visit start time is no longer in the future (clinic timezone)."""
    local_now = _local_now(now)
    start = _to_datetime(appointment.appointment_date, appointment.start_time)
    return local_now >= start


def _unpaid_hold_amount_paid(appointment):
    from billing.models import BillingRecord

    paid = (
        BillingRecord.objects.filter(appointment=appointment)
        .values_list("amount_paid", flat=True)
        .first()
    )
    return paid or Decimal("0")


def _has_cash_clinic_commitment(appointment):
    from billing.models import BillingRecord

    method = (
        BillingRecord.objects.filter(appointment=appointment)
        .values_list("payment_method", flat=True)
        .first()
    )
    return method == BillingRecord.PaymentMethod.CASH


def _void_unpaid_hold_bill(appointment):
    from billing.models import BillingRecord

    billing = BillingRecord.objects.filter(appointment=appointment).first()
    if not billing or (billing.amount_paid or Decimal("0")) > 0:
        return
    billing.total_amount = Decimal("0")
    billing.amount_paid = Decimal("0")
    billing.description = BillingRecord.VOIDED_RESERVATION_DESCRIPTION
    billing.save()


def _is_online_unpaid_hold(appointment) -> bool:
    return appointment.booking_source == Appointment.BookingSource.ONLINE


def _online_hold_window_elapsed(appointment, now) -> bool:
    expires = appointment.pencil_expires_at
    if expires is None:
        expires = unpaid_hold_expires_at(appointment.created_at)
    return now >= expires


def cancel_unpaid_hold_if_due(appointment) -> bool:
    """
    Cancel an unpaid pending or pencil row when it is due.
    Online cash and GCash holds last 4 clinic-open hours (nights and Sunday
    do not count). They are not cancelled at visit start while that clock
    is still running. Staff clinic bookings wait until the visit start.
    """
    from notifications.services import (
        notify_cash_not_confirmed,
        notify_unpaid_hold_expired,
        notify_waiting_list_for_freed_slot,
    )

    with transaction.atomic():
        locked = (
            Appointment.objects.select_for_update()
            .filter(pk=appointment.pk)
            .first()
        )
        if locked is None:
            return False
        if locked.status not in (
            Appointment.Status.PENDING,
            Appointment.Status.PENCIL_BOOKED,
        ):
            return False
        if _unpaid_hold_amount_paid(locked) > 0:
            return False

        now = timezone.now()
        slot_passed = unpaid_hold_slot_has_passed(locked, now)
        cash_hold = _has_cash_clinic_commitment(locked)
        if _is_online_unpaid_hold(locked):
            if not _online_hold_window_elapsed(locked, now):
                return False
            cancel_reason = Appointment.CancellationReason.HOLD_EXPIRED
        else:
            if not slot_passed:
                return False
            cancel_reason = (
                Appointment.CancellationReason.CASH_NOT_CONFIRMED
                if cash_hold
                else Appointment.CancellationReason.HOLD_EXPIRED
            )

        _void_unpaid_hold_bill(locked)
        locked.status = Appointment.Status.CANCELLED
        locked.cancellation_fee = Decimal("0")
        locked.cancellation_reason = cancel_reason
        locked.cancellation_details = ""
        locked.save(
            update_fields=[
                "status",
                "cancellation_fee",
                "cancellation_reason",
                "cancellation_details",
                "updated_at",
            ]
        )
        procedure_ids = list(locked.procedures.values_list("id", flat=True))
        appointment_date = locked.appointment_date
        start_time = locked.start_time

    if cash_hold:
        notify_cash_not_confirmed(locked)
    else:
        notify_unpaid_hold_expired(locked)
        notify_waiting_list_for_freed_slot(
            appointment_date,
            procedure_ids,
            start_time=start_time,
            exclude_patient=locked.patient,
        )
    appointment.status = Appointment.Status.CANCELLED
    appointment.cancellation_reason = cancel_reason
    appointment.cancellation_details = ""
    return True


def release_expired_unpaid_holds(*, patient=None, appointment_date=None):
    """Cancel due unpaid holds. Returns the appointments that were cancelled."""
    qs = Appointment.objects.filter(
        status__in=(
            Appointment.Status.PENDING,
            Appointment.Status.PENCIL_BOOKED,
        )
    )
    if patient is not None:
        qs = qs.filter(patient=patient)
    if appointment_date is not None:
        qs = qs.filter(appointment_date=appointment_date)
    released = []
    for appt in qs.iterator():
        if cancel_unpaid_hold_if_due(appt):
            released.append(appt)
    return released


def _lock_chair():
    from .models import ClinicSetting

    list(ClinicSetting.objects.select_for_update().order_by("pk")[:1])


def assert_slot_available(
    appointment_date,
    start_time,
    end_time,
    exclude_appointment_id=None,
):
    """Lock and verify slot availability under concurrency (call inside transaction.atomic)."""
    release_expired_unpaid_holds(appointment_date=appointment_date)
    _lock_chair()
    qs = Appointment.objects.select_for_update().filter(
        appointment_date=appointment_date,
        status__in=CHAIR_BLOCKING_STATUSES,
    )
    if exclude_appointment_id:
        qs = qs.exclude(pk=exclude_appointment_id)
    existing = list(qs.order_by("pk"))

    if len(existing) >= get_max_daily_patients():
        raise SlotUnavailableError("appointment_date", "This day is fully booked.")

    for booked in existing:
        if _times_overlap(start_time, end_time, booked.start_time, booked.end_time):
            raise SlotUnavailableError(
                "start_time",
                "Selected time slot is no longer available.",
            )


def get_daily_appointment_count(appointment_date: date) -> int:
    release_expired_unpaid_holds(appointment_date=appointment_date)
    return Appointment.objects.filter(
        appointment_date=appointment_date,
        status__in=CHAIR_BLOCKING_STATUSES,
    ).count()


def is_daily_capacity_full(appointment_date: date) -> bool:
    return get_daily_appointment_count(appointment_date) >= get_max_daily_patients()


def get_booked_ranges(appointment_date: date):
    release_expired_unpaid_holds(appointment_date=appointment_date)
    appointments = Appointment.objects.filter(
        appointment_date=appointment_date,
        status__in=CHAIR_BLOCKING_STATUSES,
    )
    return [(a.start_time, a.end_time) for a in appointments]


def list_chair_start_times(appointment_date: date, duration_minutes: int):
    """Clinic start times that fit the visit, including times that are already booked."""
    if not is_clinic_day(appointment_date) or duration_minutes < 1:
        return []

    today = timezone.localdate()
    now = timezone.localtime()
    times = []
    current = datetime.combine(appointment_date, get_clinic_open_time())
    end_of_day = datetime.combine(appointment_date, get_clinic_close_time())

    while current + timedelta(minutes=duration_minutes) <= end_of_day:
        slot_start = current.time()
        slot_end = (current + timedelta(minutes=duration_minutes)).time()

        if _overlaps_lunch(slot_start, slot_end):
            current = datetime.combine(appointment_date, get_lunch_end_time())
            continue

        if appointment_date == today:
            slot_dt = _to_datetime(appointment_date, slot_start)
            if slot_dt <= now:
                current += timedelta(minutes=SLOT_INTERVAL_MINUTES)
                continue

        times.append(
            {
                "start_time": slot_start.strftime("%H:%M"),
                "end_time": slot_end.strftime("%H:%M"),
            }
        )
        current += timedelta(minutes=SLOT_INTERVAL_MINUTES)

    return times
def _align_to_hour_grid(moment: datetime, appointment_date: date) -> datetime:
    """Move a clock time forward onto the clinic open-time hour grid."""
    origin = datetime.combine(appointment_date, get_clinic_open_time())
    step = timedelta(minutes=SLOT_INTERVAL_MINUTES)
    if moment <= origin:
        return origin
    elapsed = moment - origin
    steps = (elapsed + step - timedelta(microseconds=1)) // step
    return origin + (steps * step)


def generate_time_slots(appointment_date: date, duration_minutes: int):
    if not is_clinic_day(appointment_date):
        return []

    if is_daily_capacity_full(appointment_date):
        return []

    today = timezone.localdate()
    now = timezone.localtime()
    booked = get_booked_ranges(appointment_date)
    slots = []

    current = _align_to_hour_grid(
        datetime.combine(appointment_date, get_clinic_open_time()),
        appointment_date,
    )
    end_of_day = datetime.combine(appointment_date, get_clinic_close_time())

    while current + timedelta(minutes=duration_minutes) <= end_of_day:
        aligned = _align_to_hour_grid(current, appointment_date)
        if aligned != current:
            current = aligned
            continue

        slot_start = current.time()
        slot_end = (current + timedelta(minutes=duration_minutes)).time()

        if _overlaps_lunch(slot_start, slot_end):
            lunch_end = datetime.combine(appointment_date, get_lunch_end_time())
            nxt = _align_to_hour_grid(lunch_end, appointment_date)
            if nxt <= current:
                nxt = current + timedelta(minutes=SLOT_INTERVAL_MINUTES)
            current = nxt
            continue

        if appointment_date == today:
            slot_dt = _to_datetime(appointment_date, slot_start)
            if slot_dt <= now:
                current += timedelta(minutes=SLOT_INTERVAL_MINUTES)
                continue

        conflict = any(
            _times_overlap(slot_start, slot_end, b_start, b_end)
            for b_start, b_end in booked
        )
        if not conflict:
            slots.append(
                {
                    "start_time": slot_start.strftime("%H:%M"),
                    "end_time": slot_end.strftime("%H:%M"),
                }
            )

        current += timedelta(minutes=SLOT_INTERVAL_MINUTES)

    return slots


def _format_duration_label(minutes: int) -> str:
    if minutes < 60:
        return f"{minutes} min"
    hrs = minutes // 60
    mins = minutes % 60
    if mins == 0:
        return f"{hrs} hour" if hrs == 1 else f"{hrs} hours"
    return f"{hrs} hr {mins} min"


def get_slots_meta(appointment_date: date, duration_minutes: int):
    daily_full = is_daily_capacity_full(appointment_date)
    slots = [] if daily_full else generate_time_slots(appointment_date, duration_minutes)
    message = ""
    closed_message = clinic_unavailable_message(appointment_date)
    if closed_message:
        message = (
            "Clinic is closed on Sundays."
            if not weekday_clinic_day(appointment_date)
            else closed_message
        )
    elif daily_full:
        message = (
            f"This day is fully booked ({get_max_daily_patients()} patients max). "
            "Join the waiting list below."
        )
    elif duration_minutes < 1:
        message = "Select at least one procedure to calculate appointment duration."
    elif not slots and is_clinic_day(appointment_date):
        message = (
            f"No { _format_duration_label(duration_minutes) } slots fit on this date. "
            "Try another date or fewer procedures."
        )
    return {
        "slots": slots,
        "start_times": list_chair_start_times(appointment_date, duration_minutes),
        "daily_full": daily_full,
        "daily_count": get_daily_appointment_count(appointment_date),
        "max_daily_patients": get_max_daily_patients(),
        "duration_minutes": duration_minutes,
        "duration_label": _format_duration_label(duration_minutes),
        "message": message,
    }


def hours_until_appointment(appointment) -> float:
    appt_dt = _to_datetime(appointment.appointment_date, appointment.start_time)
    return (appt_dt - timezone.now()).total_seconds() / 3600


def patient_can_cancel_appointment(appointment) -> bool:
    """Patients may cancel an active visit at any time. Staff fees stay separate."""
    return appointment.status in Appointment.ACTIVE_STATUSES


def calculate_cancellation_fee(appointment: Appointment):
    from billing.services import is_uncommitted_booking

    if is_uncommitted_booking(appointment):
        return Decimal("0")

    appt_dt = _to_datetime(appointment.appointment_date, appointment.start_time)
    hours_until = (appt_dt - timezone.now()).total_seconds() / 3600
    if hours_until < get_cancellation_window_hours():
        return get_no_show_fee()
    return Decimal("0")


def get_procedure_duration_and_total(procedure_ids):
    procedures = list(
        Procedure.objects.filter(id__in=procedure_ids, is_active=True).order_by("name")
    )
    if len(procedures) != len(procedure_ids):
        return None, None, None
    duration = sum(scheduled_duration_minutes(p) for p in procedures)
    total_amount = sum(p.price for p in procedures)
    return procedures, duration, total_amount


def resolve_booking_package(package_id):
    from .models import ProcedurePackage

    try:
        package = ProcedurePackage.objects.prefetch_related("procedures").get(
            pk=package_id,
            is_active=True,
        )
    except ProcedurePackage.DoesNotExist:
        return None, None, None, None

    procedures = list(package.procedures.filter(is_active=True).order_by("name"))
    if not procedures:
        return None, None, None, None

    duration = sum(scheduled_duration_minutes(p) for p in procedures)
    return package, procedures, duration, package.package_price


def resolve_booking_selection(procedure_ids=None, package_id=None):
    if package_id:
        package, procedures, duration, total = resolve_booking_package(package_id)
        if not procedures:
            return None
        return {
            "package": package,
            "procedures": procedures,
            "procedure_ids": [p.id for p in procedures],
            "duration_minutes": duration,
            "total_amount": total,
        }

    procedures, duration, total = get_procedure_duration_and_total(procedure_ids or [])
    if not procedures:
        return None
    return {
        "package": None,
        "procedures": procedures,
        "procedure_ids": [p.id for p in procedures],
        "duration_minutes": duration,
        "total_amount": total,
    }


def find_compatible_slots(procedure_ids, preferred_date=None, scan_days=21, package_id=None):
    """
    Auto-match appointment duration from selected procedures or package and return
    compatible time slots.
    """
    if package_id:
        resolved = resolve_booking_selection(package_id=package_id)
    else:
        resolved = resolve_booking_selection(procedure_ids=procedure_ids)

    if not resolved:
        return {
            "procedures": [],
            "duration_minutes": 0,
            "duration_label": _format_duration_label(0),
            "total_amount": "0",
            "package_id": package_id,
            "date": None,
            "slots": [],
            "auto_matched": False,
            "message": "Select at least one valid procedure or package.",
        }

    procedures = resolved["procedures"]
    duration = resolved["duration_minutes"]
    total_amount = resolved["total_amount"]
    procedure_ids = resolved["procedure_ids"]

    base = {
        "procedures": [
            {
                "id": p.id,
                "name": p.name,
                "duration_minutes": scheduled_duration_minutes(p),
                "price": str(p.price),
            }
            for p in procedures
        ],
        "duration_minutes": duration,
        "duration_label": _format_duration_label(duration),
        "total_amount": str(total_amount),
        "package_id": package_id,
        "auto_matched": True,
    }

    if preferred_date:
        if preferred_date < timezone.localdate():
            return {
                **base,
                "date": None,
                "slots": [],
                "daily_full": False,
                "message": "Cannot book a date in the past.",
            }
        meta = get_slots_meta(preferred_date, duration)
        msg = meta["message"]
        if meta["slots"] and not msg:
            msg = (
                f"Showing {len(meta['slots'])} compatible time(s) for your "
                f"{_format_duration_label(duration)} appointment."
            )
        return {
            **base,
            "date": preferred_date.isoformat(),
            "slots": meta["slots"],
            "start_times": meta["start_times"],
            "daily_full": meta["daily_full"],
            "message": msg,
        }

    start = timezone.localdate()
    matched_date = None
    slots = []
    message = ""

    for offset in range(scan_days):
        candidate = start + timedelta(days=offset)
        if not is_clinic_day(candidate):
            continue
        meta = get_slots_meta(candidate, duration)
        if meta["slots"]:
            matched_date = candidate
            slots = meta["slots"]
            message = (
                f"Auto-matched: {len(slots)} available time(s) for your "
                f"{_format_duration_label(duration)} appointment on "
                f"{candidate.strftime('%A, %b %d')}."
            )
            break

    if not matched_date:
        message = (
            f"No compatible {_format_duration_label(duration)} slots found in the "
            f"next {scan_days} days. Join the waiting list or try fewer procedures."
        )

    return {
        **base,
        "date": matched_date.isoformat() if matched_date else None,
        "slots": slots,
        "daily_full": False,
        "message": message,
    }


def _visit_start_reached(appointment, now) -> bool:
    start_dt = _to_datetime(appointment.appointment_date, appointment.start_time)
    return now >= start_dt


_UNSET = object()


def staff_visit_role(request):
    """Signed-in staff close-visit role, computed once per request."""
    if request is None:
        return None
    if getattr(request, "_staff_visit_close_role_cached", False):
        return request._staff_visit_close_role
    request._staff_visit_close_role = _visit_close_role(getattr(request, "user", None))
    request._staff_visit_close_role_cached = True
    return request._staff_visit_close_role


def can_complete_appointment(appointment, *, user=None, now=None, role=_UNSET):
    """True when this user may mark the appointment completed.

    - Admin / dentist: once the slot has started (clinic timezone)
    - Receptionist: never (Complete is clinical sign-off)
    """
    if appointment.status not in COMPLETABLE_STATUSES:
        return False
    now = now or timezone.localtime()
    if role is _UNSET:
        role = _visit_close_role(user)
    if role in ("admin", "dentist"):
        return _visit_start_reached(appointment, now)
    return False


def can_mark_no_show_appointment(appointment, *, user=None, now=None, role=_UNSET):
    """True when this user may mark the appointment as no-show.

    - Admin / dentist: once the slot has started (clinic timezone)
    - Receptionist: during today's slot + grace window only
    """
    if appointment.status not in COMPLETABLE_STATUSES:
        return False
    now = now or timezone.localtime()
    if role is _UNSET:
        role = _visit_close_role(user)
    if role in ("admin", "dentist"):
        return _visit_start_reached(appointment, now)
    if role == "receptionist":
        return _within_receptionist_close_window(appointment, now=now)
    return False


def _visit_close_role(user):
    if not user or not getattr(user, "is_authenticated", False):
        return None
    if getattr(user, "is_superuser", False):
        return "admin"
    slugs = set(getattr(user, "role_slugs", None) or [])
    if not slugs and hasattr(user, "user_roles"):
        slugs = set(user.user_roles.values_list("role__slug", flat=True))
    if Role.ADMIN in slugs:
        return "admin"
    if Role.DENTIST in slugs:
        return "dentist"
    if Role.RECEPTIONIST in slugs:
        return "receptionist"
    return None


def _within_receptionist_close_window(appointment, *, now):
    today = timezone.localdate(now)
    if appointment.appointment_date != today:
        return False
    start_dt = _to_datetime(appointment.appointment_date, appointment.start_time)
    end_dt = _to_datetime(appointment.appointment_date, appointment.end_time)
    grace_end = end_dt + timedelta(minutes=COMPLETION_GRACE_MINUTES)
    return start_dt <= now <= grace_end


def get_next_available_slot(appointment_date: date, duration_minutes: int):
    """Return the first available slot on a given date, respecting clinic rules."""
    if duration_minutes < 1:
        return None
    if not is_clinic_day(appointment_date):
        return None
    slots = generate_time_slots(appointment_date, duration_minutes)
    if not slots:
        return None
    first = slots[0]
    return {
        "date": appointment_date.isoformat(),
        "start_time": first["start_time"],
        "end_time": first["end_time"],
        "duration_minutes": duration_minutes,
        "duration_label": _format_duration_label(duration_minutes),
    }
