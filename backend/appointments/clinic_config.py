from datetime import datetime, time, timedelta
from decimal import Decimal

from django.utils import timezone

DEFAULTS = {
    "pencil_booking_hours": "4",
    "max_daily_patients": "10",
    "cancellation_window_hours": "24",
    "no_show_fee": "300",
    "clinic_open": "09:00",
    "clinic_close": "18:00",
    "lunch_start": "12:00",
    "lunch_end": "13:00",
    "sms_enabled": "false",
}

_SMS_ON = {"true", "1", "yes", "on"}


def get_setting(key, default=None):
    from .models import ClinicSetting

    try:
        return ClinicSetting.objects.get(key=key).value
    except ClinicSetting.DoesNotExist:
        return default if default is not None else DEFAULTS.get(key, "")


def sms_enabled():
    """True only for true/1/yes/on. A missing row stays off."""
    raw = get_setting("sms_enabled", "false")
    return str(raw or "").strip().lower() in _SMS_ON


def get_pencil_booking_hours():
    return int(get_setting("pencil_booking_hours", DEFAULTS["pencil_booking_hours"]))


def get_max_daily_patients():
    return int(get_setting("max_daily_patients", DEFAULTS["max_daily_patients"]))


def get_cancellation_window_hours():
    return int(
        get_setting("cancellation_window_hours", DEFAULTS["cancellation_window_hours"])
    )


def get_no_show_fee():
    return Decimal(get_setting("no_show_fee", DEFAULTS["no_show_fee"]))


def _parse_time_string(value):
    parts = value.strip().split(":")
    return time(int(parts[0]), int(parts[1]))


def get_clinic_open_time():
    return _parse_time_string(get_setting("clinic_open", DEFAULTS["clinic_open"]))


def get_clinic_close_time():
    return _parse_time_string(get_setting("clinic_close", DEFAULTS["clinic_close"]))


def get_lunch_start_time():
    return _parse_time_string(get_setting("lunch_start", DEFAULTS["lunch_start"]))


def get_lunch_end_time():
    return _parse_time_string(get_setting("lunch_end", DEFAULTS["lunch_end"]))


def weekday_clinic_day(day):
    return day.weekday() < 6


def get_manual_closure(day):
    from .models import ClinicClosure

    return ClinicClosure.objects.filter(closed_date=day).first()


def closed_dates_between(start_day, end_day):
    from .models import ClinicClosure

    return set(
        ClinicClosure.objects.filter(
            closed_date__gte=start_day,
            closed_date__lte=end_day,
        ).values_list("closed_date", flat=True)
    )


def is_clinic_open_day(day, closed_dates=None):
    if not weekday_clinic_day(day):
        return False
    if closed_dates is not None:
        return day not in closed_dates
    return get_manual_closure(day) is None


def _aware_on(day, clock):
    return timezone.make_aware(datetime.combine(day, clock))


def next_clinic_open_datetime(when=None, closed_dates=None):
    """First instant the clinic is open at or after `when` (Mon–Sat open–close)."""
    local = timezone.localtime(when or timezone.now())
    if closed_dates is None:
        closed_dates = closed_dates_between(local.date(), local.date() + timedelta(days=60))
    for _ in range(60):
        if is_clinic_open_day(local.date(), closed_dates=closed_dates):
            open_dt = _aware_on(local.date(), get_clinic_open_time())
            close_dt = _aware_on(local.date(), get_clinic_close_time())
            if local < open_dt:
                return open_dt
            if local < close_dt:
                return local
        local = _aware_on(local.date() + timedelta(days=1), get_clinic_open_time())
    return local


def add_clinic_open_hours(start, hours):
    """Add `hours` that count only while the clinic is open (not after close, Sunday, or a closed date)."""
    remaining = timedelta(hours=float(hours))
    local = timezone.localtime(start)
    closed_dates = closed_dates_between(local.date(), local.date() + timedelta(days=60))
    cursor = next_clinic_open_datetime(start, closed_dates=closed_dates)
    for _ in range(60):
        if remaining <= timedelta(0):
            return cursor
        close_dt = _aware_on(cursor.date(), get_clinic_close_time())
        if not is_clinic_open_day(cursor.date(), closed_dates=closed_dates) or cursor >= close_dt:
            cursor = next_clinic_open_datetime(
                close_dt + timedelta(seconds=1),
                closed_dates=closed_dates,
            )
            continue
        chunk = close_dt - cursor
        if remaining <= chunk:
            return cursor + remaining
        remaining -= chunk
        cursor = next_clinic_open_datetime(
            close_dt + timedelta(seconds=1),
            closed_dates=closed_dates,
        )
    return cursor


def unpaid_hold_expires_at(booked_at=None, hours=None):
    return add_clinic_open_hours(
        booked_at or timezone.now(),
        get_pencil_booking_hours() if hours is None else hours,
    )


def get_clinic_info():
    return {
        "schedule": "Monday – Saturday, 9:00 AM – 6:00 PM",
        "lunch_break": "12:00 PM – 1:00 PM",
        "max_daily_patients": get_max_daily_patients(),
        "pencil_booking_hours": get_pencil_booking_hours(),
        "cancellation_window_hours": get_cancellation_window_hours(),
        "no_show_fee": str(get_no_show_fee()),
        "appointment_statuses": [
            {"value": s.value, "label": s.label}
            for s in __import__(
                "appointments.models", fromlist=["Appointment"]
            ).Appointment.Status
        ],
    }
