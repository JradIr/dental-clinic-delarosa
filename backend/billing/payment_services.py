import re
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from appointments.models import Appointment
from audit.models import AuditLog
from audit.services import log_audit
from notifications.services import (
    notify_appointment_cancelled,
    notify_appointment_confirmed,
    notify_cash_payment_recorded,
    notify_cash_confirmed,
    notify_payment_approved,
    notify_payment_rejected,
    notify_waiting_list_for_freed_slot,
)

from .models import BillingRecord, PaymentSubmission


def confirm_pencil_appointment_if_paid(billing: BillingRecord):
    """Promote unpaid holds → confirmed when the linked bill is fully paid."""
    if billing.payment_status != BillingRecord.PaymentStatus.PAID:
        return False
    appointment = billing.appointment
    if appointment and appointment.status in (
        Appointment.Status.PENCIL_BOOKED,
        Appointment.Status.PENDING,
    ):
        appointment.status = Appointment.Status.CONFIRMED
        appointment.save(update_fields=["status", "updated_at"])
        if billing.payment_method == BillingRecord.PaymentMethod.CASH:
            notify_cash_payment_recorded(billing)
        notify_appointment_confirmed(appointment)
        appointment.pencil_expires_at = None
        appointment.save(update_fields=["status", "pencil_expires_at", "updated_at"])
        if billing.payment_method == BillingRecord.PaymentMethod.CASH:
            notify_cash_confirmed(appointment)
        else:
            notify_appointment_confirmed(appointment)
        return True
    return False


def confirm_cash_hold(appointment):
    """Collect cash on a pencil hold and confirm the visit. Booking itself never does this."""
    if appointment.status not in (
        Appointment.Status.PENDING,
        Appointment.Status.PENCIL_BOOKED,
        Appointment.Status.CONFIRMED,
    ):
        raise ValueError("This visit cannot be confirmed for cash.")

    billing = (
        BillingRecord.objects.select_for_update()
        .filter(appointment=appointment)
        .first()
    )
    if billing is None or billing.payment_method != BillingRecord.PaymentMethod.CASH:
        raise ValueError("This visit is not a cash booking.")
    if (
        appointment.status == Appointment.Status.CONFIRMED
        and billing.amount_paid >= billing.total_amount
    ):
        return appointment

    billing.amount_paid = billing.total_amount
    billing.payment_method = BillingRecord.PaymentMethod.CASH
    billing.save()
    if appointment.status != Appointment.Status.CONFIRMED:
        confirm_pencil_appointment_if_paid(billing)
    else:
        notify_cash_confirmed(appointment)
    appointment.refresh_from_db()
    return appointment


def commit_cash_clinic_payment(billing: BillingRecord) -> BillingRecord:
    """Record a clinic cash choice. Balance stays unpaid until reception collects it."""
    appointment = billing.appointment
    if appointment is None or appointment.status not in (
        Appointment.Status.PENDING,
        Appointment.Status.PENCIL_BOOKED,
    ):
        raise ValueError("This visit cannot be paid at the clinic.")
    if billing.balance <= 0:
        raise ValueError("This bill is already paid.")

    with transaction.atomic():
        locked = (
            BillingRecord.objects.select_for_update(of=("self",))
            .select_related("appointment")
            .get(pk=billing.pk)
        )
        if locked.balance <= 0:
            raise ValueError("This bill is already paid.")
        locked.payment_method = BillingRecord.PaymentMethod.CASH
        locked.save(update_fields=["payment_method", "updated_at"])
        appt = locked.appointment
        if appt is not None and appt.pencil_expires_at is not None:
            appt.pencil_expires_at = None
            appt.save(update_fields=["pencil_expires_at", "updated_at"])
        locked.refresh_from_db()
    return locked


def build_payment_reference(billing_record_id):
    return f"BDC-{billing_record_id}"


def normalize_gcash_reference(reference: str) -> str:
    """Canonical form: uppercase letters and digits only."""
    return re.sub(r"[^A-Z0-9]", "", (reference or "").upper())


def payment_amount_mismatch(submitted_amount, ocr_amount) -> bool:
    """True when patient-entered amount differs from OCR-read receipt amount."""
    if ocr_amount is None:
        return False
    return abs(Decimal(submitted_amount) - Decimal(ocr_amount)) > Decimal("0.01")


def gcash_reference_already_used(reference: str, *, exclude_submission_id=None) -> bool:
    """True if ref is on a pending or approved submission (rejected may reuse)."""
    ref = normalize_gcash_reference(reference)
    if not ref:
        return False
    qs = PaymentSubmission.objects.exclude(
        status=PaymentSubmission.Status.REJECTED
    ).only("pk", "reference_number")
    if exclude_submission_id:
        qs = qs.exclude(pk=exclude_submission_id)
    for submission in qs.iterator():
        if normalize_gcash_reference(submission.reference_number) == ref:
            return True
    return False


def assert_gcash_reference_available(reference: str, *, exclude_submission_id=None) -> None:
    if gcash_reference_already_used(reference, exclude_submission_id=exclude_submission_id):
        raise ValueError(
            "This GCash reference number is already used on another payment submission."
        )


def get_payment_info_payload(request):
    from config.media_urls import absolute_media_url

    from .models import ClinicPaymentConfig

    config = ClinicPaymentConfig.get_solo()
    qr_url = absolute_media_url(request, config.gcash_qr) if config.gcash_qr else None

    return {
        "gcash_number": config.gcash_number,
        "gcash_account_name": config.gcash_account_name,
        "gcash_qr_url": qr_url,
        "is_configured": bool(
            (config.gcash_number or "").strip()
            and (config.gcash_account_name or "").strip()
        ),
        "has_qr": bool(config.gcash_qr),
        "instructions": (
            "Send the exact amount, then upload a clear GCash receipt. "
            "The reference number is read automatically."
        ),
    }


@transaction.atomic
def approve_payment_submission(submission: PaymentSubmission, reviewer, *, ip_address=None):
    if submission.status != PaymentSubmission.Status.PENDING:
        raise ValueError("This submission has already been reviewed.")

    assert_gcash_reference_available(
        submission.reference_number,
        exclude_submission_id=submission.pk,
    )

    billing = (
        BillingRecord.objects.select_for_update()
        .get(pk=submission.billing_record_id)
    )
    amount = Decimal(submission.amount)
    if amount <= 0:
        raise ValueError("Payment amount must be greater than zero.")

    balance = billing.balance
    if amount > balance:
        raise ValueError(
            f"Amount exceeds remaining balance (₱{balance})."
        )

    billing.amount_paid = billing.amount_paid + amount
    billing.payment_method = BillingRecord.PaymentMethod.GCASH
    billing.save()

    submission.status = PaymentSubmission.Status.APPROVED
    submission.reviewed_by = reviewer
    submission.reviewed_at = timezone.now()
    submission.rejection_reason = ""
    submission.save(
        update_fields=[
            "status",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )

    confirm_pencil_appointment_if_paid(billing)

    notify_payment_approved(submission, billing)

    log_audit(
        actor=reviewer,
        action=AuditLog.Action.APPROVE,
        module="billing",
        resource_type="payment_submission",
        resource_id=submission.pk,
        summary=(
            f"GCash payment #{submission.pk} approved — "
            f"₱{submission.amount} ref {submission.reference_number} "
            f"({submission.patient.email})"
        ),
        changes={
            "amount": str(submission.amount),
            "reference_number": submission.reference_number,
            "patient_id": submission.patient_id,
            "patient_email": submission.patient.email,
            "billing_record_id": submission.billing_record_id,
            "payment_status": billing.payment_status,
        },
        ip_address=ip_address,
    )
    return submission


def cancel_unpaid_appointment_for_rejected_proof(submission, reason=""):
    """Cancel the linked unpaid reservation and notify the patient with staff comments."""
    billing = submission.billing_record
    appointment = getattr(billing, "appointment", None)
    if not appointment or appointment.status not in Appointment.ACTIVE_STATUSES:
        return None
    if billing.amount_paid > 0:
        return None

    from appointments.services import calculate_cancellation_fee
    from billing.services import apply_cancellation_billing

    comment = (reason or "").strip() or "Payment proof rejected."
    fee = calculate_cancellation_fee(appointment)
    appointment.status = Appointment.Status.CANCELLED
    appointment.cancellation_fee = fee
    appointment.cancellation_reason = Appointment.CancellationReason.OTHER
    appointment.cancellation_details = comment
    appointment.save(
        update_fields=[
            "status",
            "cancellation_fee",
            "cancellation_reason",
            "cancellation_details",
            "updated_at",
        ]
    )
    apply_cancellation_billing(appointment, fee)
    notify_appointment_cancelled(appointment, fee)
    procedure_ids = list(appointment.procedures.values_list("id", flat=True))
    notify_waiting_list_for_freed_slot(
        appointment.appointment_date,
        procedure_ids,
        start_time=appointment.start_time,
    )
    return appointment


@transaction.atomic
def reject_payment_submission(
    submission: PaymentSubmission, reviewer, reason="", *, ip_address=None
):
    if submission.status != PaymentSubmission.Status.PENDING:
        raise ValueError("This submission has already been reviewed.")

    rejection_reason = (reason or "").strip()
    if not rejection_reason:
        raise ValueError("A rejection comment is required.")

    submission.status = PaymentSubmission.Status.REJECTED
    submission.reviewed_by = reviewer
    submission.reviewed_at = timezone.now()
    submission.rejection_reason = rejection_reason
    submission.save(
        update_fields=[
            "status",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )
    cancelled_appointment = cancel_unpaid_appointment_for_rejected_proof(
        submission, reason=submission.rejection_reason
    )
    if cancelled_appointment is not None:
        cancelled_appointment.refresh_from_db()
        if cancelled_appointment.status != Appointment.Status.CANCELLED:
            raise ValueError("The appointment stayed pending and was not cancelled.")
    notify_payment_rejected(
        submission,
        reason=submission.rejection_reason,
        appointment_cancelled=cancelled_appointment is not None,
    )

    log_audit(
        actor=reviewer,
        action=AuditLog.Action.REJECT,
        module="billing",
        resource_type="payment_submission",
        resource_id=submission.pk,
        summary=(
            f"GCash payment #{submission.pk} rejected — "
            f"ref {submission.reference_number} ({submission.patient.email})"
        ),
        changes={
            "amount": str(submission.amount),
            "reference_number": submission.reference_number,
            "patient_id": submission.patient_id,
            "patient_email": submission.patient.email,
            "billing_record_id": submission.billing_record_id,
            "rejection_reason": submission.rejection_reason,
        },
        ip_address=ip_address,
    )
    return submission, cancelled_appointment
