from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, Sum
from django.utils import timezone

from appointments.models import Appointment, WaitingListEntry
from billing.models import BillingRecord, DownPaymentRequest, PaymentSubmission
from users.models import Role, User


def _month_start(d: date) -> date:
    return d.replace(day=1)


def _revenue_by_payment_method(billing_qs) -> dict:
    """Sum amount_paid grouped by BillingRecord.payment_method (cash, gcash, other only)."""
    totals = {method: Decimal("0") for method in DISPLAY_PAYMENT_METHODS}

    for row in billing_qs.values("payment_method").annotate(total=Sum("amount_paid")):
        method = row["payment_method"] or ""
        if method in totals:
            totals[method] = row["total"] or Decimal("0")

    return {key: str(value) for key, value in totals.items()}


def _approved_gcash_submissions(start: date, end: date) -> dict:
    """Approved GCash payment verifications in the date range."""
    qs = PaymentSubmission.objects.filter(
        status=PaymentSubmission.Status.APPROVED,
        reviewed_at__date__gte=start,
        reviewed_at__date__lte=end,
    )
    stats = qs.aggregate(count=Count("id"), total=Sum("amount"))
    return {
        "approved_count": stats["count"] or 0,
        "approved_total": str(stats["total"] or Decimal("0")),
    }


def get_dashboard_stats() -> dict:
    from appointments.services import release_expired_unpaid_holds

    release_expired_unpaid_holds()
    today = timezone.localdate()
    month_start = _month_start(today)

    today_appointments = Appointment.objects.filter(appointment_date=today).exclude(
        status=Appointment.Status.CANCELLED
    )
    pending_statuses = [
        Appointment.Status.PENDING,
        Appointment.Status.PENCIL_BOOKED,
    ]

    revenue_today = BillingRecord.objects.filter(created_at__date=today).aggregate(
        total=Sum("amount_paid")
    )["total"] or Decimal("0")

    revenue_month = BillingRecord.objects.filter(created_at__date__gte=month_start).aggregate(
        total=Sum("amount_paid")
    )["total"] or Decimal("0")

    patient_records = User.objects.filter(
        deleted_at__isnull=True,
        user_roles__role__slug=Role.USER,
    ).distinct()
    total_patients = patient_records.count()
    active_patients = patient_records.filter(is_active=True).count()

    new_patients_month = User.objects.filter(
        deleted_at__isnull=True,
        created_at__date__gte=month_start,
        user_roles__role__slug=Role.USER,
    ).distinct().count()

    unpaid_records = BillingRecord.objects.filter(
        payment_status__in=[
            BillingRecord.PaymentStatus.UNPAID,
            BillingRecord.PaymentStatus.PARTIAL,
        ]
    )
    outstanding_balance = sum(r.balance for r in unpaid_records)

    return {
        "date": today.isoformat(),
        "today_appointments": today_appointments.count(),
        "pending_appointments": Appointment.objects.filter(status__in=pending_statuses).count(),
        "pencil_booked": Appointment.objects.filter(
            status=Appointment.Status.PENCIL_BOOKED
        ).count(),
        "waiting_list_count": WaitingListEntry.objects.filter(is_active=True).count(),
        "pending_down_payments": DownPaymentRequest.objects.filter(
            status=DownPaymentRequest.Status.PENDING
        ).count(),
        "pending_payment_verifications": PaymentSubmission.objects.filter(
            status=PaymentSubmission.Status.PENDING
        ).count(),
        "revenue_today": str(revenue_today),
        "revenue_month": str(revenue_month),
        "outstanding_balance": str(outstanding_balance),
        "outstanding_records": unpaid_records.count(),
        "total_patients": total_patients,
        "active_patients": active_patients,
        "new_patients_month": new_patients_month,
    }


DISPLAY_PAYMENT_METHODS = ("cash", "gcash", "other")


def resolve_report_dates(
    period: str, from_date: date | None, to_date: date | None
) -> tuple[date, date]:
    today = timezone.localdate()

    if from_date and to_date:
        return from_date, to_date
    if period == "daily":
        return today, today
    if period == "weekly":
        return today - timedelta(days=today.weekday()), today
    if period == "monthly":
        return _month_start(today), today
    if period == "quarterly":
        quarter_month = ((today.month - 1) // 3) * 3 + 1
        return today.replace(month=quarter_month, day=1), today
    return _month_start(today), today


def get_payment_details_report(
    period: str, from_date: date | None, to_date: date | None
) -> dict:
    """Collected payments in period, grouped for Cash / GCash / Other tabs."""
    start, end = resolve_report_dates(period, from_date, to_date)
    buckets = {method: [] for method in DISPLAY_PAYMENT_METHODS}

    billing_qs = (
        BillingRecord.objects.filter(
            created_at__date__gte=start,
            created_at__date__lte=end,
            amount_paid__gt=0,
        )
        .select_related("patient", "appointment")
        .prefetch_related("payment_submissions__reviewed_by")
        .order_by("-created_at")
    )

    for record in billing_qs:
        method = record.payment_method or ""
        if method not in buckets:
            continue

        submission = (
            record.payment_submissions.filter(status=PaymentSubmission.Status.APPROVED)
            .order_by("-reviewed_at")
            .first()
        )
        reviewer = submission.reviewed_by if submission else None
        reviewed_at = submission.reviewed_at if submission else None

        buckets[method].append(
            {
                "id": record.id,
                "date": record.created_at.date().isoformat(),
                "patient_name": record.patient.full_name,
                "patient_email": record.patient.email,
                "amount": str(record.amount_paid),
                "description": record.description or "",
                "reference_number": submission.reference_number if submission else "",
                "reviewed_by": reviewer.full_name if reviewer else "",
                "reviewed_at": reviewed_at.date().isoformat() if reviewed_at else "",
                "appointment_id": record.appointment_id,
            }
        )

    return {
        "from": start.isoformat(),
        "to": end.isoformat(),
        "cash": buckets["cash"],
        "gcash": buckets["gcash"],
        "other": buckets["other"],
    }


def get_period_report(period: str, from_date: date | None, to_date: date | None) -> dict:
    start, end = resolve_report_dates(period, from_date, to_date)

    appointments = Appointment.objects.filter(
        appointment_date__gte=start,
        appointment_date__lte=end,
    )
    status_counts = {
        row["status"]: row["count"]
        for row in appointments.values("status").annotate(count=Count("id"))
    }

    billing = BillingRecord.objects.filter(created_at__date__gte=start, created_at__date__lte=end)
    revenue = billing.aggregate(
        collected=Sum("amount_paid"),
        billed=Sum("total_amount"),
    )

    completed = appointments.filter(status=Appointment.Status.COMPLETED).count()
    cancelled = appointments.filter(status=Appointment.Status.CANCELLED).count()
    cancellation_fees = appointments.filter(cancellation_fee__gt=0).aggregate(
        total=Sum("cancellation_fee")
    )["total"] or Decimal("0")

    daily_breakdown = []
    if (end - start).days <= 31:
        cursor = start
        while cursor <= end:
            day_appts = appointments.filter(appointment_date=cursor)
            day_billing = BillingRecord.objects.filter(created_at__date=cursor)
            daily_breakdown.append(
                {
                    "date": cursor.isoformat(),
                    "appointments": day_appts.count(),
                    "completed": day_appts.filter(status=Appointment.Status.COMPLETED).count(),
                    "revenue": str(
                        day_billing.aggregate(t=Sum("amount_paid"))["t"] or Decimal("0")
                    ),
                }
            )
            cursor += timedelta(days=1)

    return {
        "period": period,
        "from": start.isoformat(),
        "to": end.isoformat(),
        "appointment_counts": status_counts,
        "appointments_total": appointments.count(),
        "appointments_completed": completed,
        "appointments_cancelled": cancelled,
        "patient_visits": completed,
        "revenue_collected": str(revenue["collected"] or Decimal("0")),
        "revenue_billed": str(revenue["billed"] or Decimal("0")),
        "revenue_by_method": _revenue_by_payment_method(billing),
        "gcash_verifications": _approved_gcash_submissions(start, end),
        "cancellation_fees": str(cancellation_fees),
        "daily_breakdown": daily_breakdown,
    }
