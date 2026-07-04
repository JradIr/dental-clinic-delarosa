from decimal import Decimal

from appointments.clinic_config import get_no_show_fee
from appointments.models import Appointment

from .models import BillingRecord


def get_appointment_billing(appointment):
    return BillingRecord.objects.filter(appointment=appointment).first()


def is_uncommitted_booking(appointment):
    """Pencil reservation with no payment — free cancellation, void procedure bill."""
    if appointment.status != Appointment.Status.PENCIL_BOOKED:
        return False
    billing = get_appointment_billing(appointment)
    if not billing:
        return True
    return (billing.amount_paid or Decimal("0")) <= 0


def _merge_description(existing, note):
    existing = (existing or "").strip()
    if not existing:
        return note
    if note.lower() in existing.lower():
        return existing
    return f"{existing}; {note}"


def post_appointment_fee(*, patient, appointment, amount, description, payment_method=None):
    """Create a billing line for cancellation or no-show fees."""
    amount = Decimal(str(amount))
    if amount <= 0:
        return None
    return BillingRecord.objects.create(
        patient=patient,
        appointment=appointment,
        description=description,
        total_amount=amount,
        amount_paid=Decimal("0"),
        payment_method=payment_method or "",
    )


def _add_fee_to_appointment_billing(appointment, amount, fee_label):
    """
    Add a fee to the appointment's billing record.
    Each appointment has at most one bill (OneToOne); fees are added to that record.
    """
    amount = Decimal(str(amount))
    if amount <= 0:
        return None

    fee_label_lower = fee_label.lower()
    existing = BillingRecord.objects.filter(appointment=appointment).first()
    if existing:
        if fee_label_lower in (existing.description or "").lower():
            return existing
        note = f"{fee_label} — appointment #{appointment.pk}"
        if existing.description:
            existing.description = f"{existing.description}; {note}"
        else:
            existing.description = note
        existing.total_amount = (existing.total_amount or Decimal("0")) + amount
        existing.save(update_fields=["description", "total_amount", "updated_at"])
        return existing

    return post_appointment_fee(
        patient=appointment.patient,
        appointment=appointment,
        amount=amount,
        description=f"{fee_label} — appointment #{appointment.pk}",
    )


def apply_cancellation_billing(appointment, fee):
    """
    State-based cancellation billing:
    - pencil_booked + unpaid → void bill (₱0)
    - confirmed + early cancel → void unpaid procedure (balance ₱0)
    - confirmed + late cancel → ₱300 penalty only (not procedure + ₱300)
    """
    fee = Decimal(str(fee or 0))
    billing = get_appointment_billing(appointment)

    if is_uncommitted_booking(appointment):
        if billing:
            billing.total_amount = Decimal("0")
            billing.amount_paid = Decimal("0")
            billing.description = "Cancelled — reservation released (no charge)"
            billing.save()
        return billing

    amount_paid = billing.amount_paid if billing else Decimal("0")

    if fee <= 0:
        if billing:
            billing.total_amount = amount_paid
            billing.description = _merge_description(
                billing.description,
                "Cancelled — no cancellation fee",
            )
            billing.save()
        return billing

    penalty = fee
    if not billing:
        return post_appointment_fee(
            patient=appointment.patient,
            appointment=appointment,
            amount=penalty,
            description=f"Late cancellation penalty — appointment #{appointment.pk}",
        )

    if amount_paid >= penalty:
        billing.total_amount = amount_paid
        billing.description = _merge_description(
            billing.description,
            f"Late cancellation — ₱{penalty} penalty retained from payment",
        )
    else:
        billing.total_amount = penalty
        billing.description = _merge_description(
            billing.description,
            f"Late cancellation penalty — ₱{penalty}",
        )
    billing.save()
    return billing


def post_cancellation_fee(appointment):
    """Deprecated: use apply_cancellation_billing."""
    fee = appointment.cancellation_fee or Decimal("0")
    return apply_cancellation_billing(appointment, fee)


def post_no_show_fee(appointment):
    fee = get_no_show_fee()
    return _add_fee_to_appointment_billing(appointment, fee, "No-show fee")
