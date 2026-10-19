from decimal import Decimal

from django.conf import settings
from django.db import models


class BillingRecord(models.Model):
    VOIDED_RESERVATION_DESCRIPTION = "Cancelled — reservation released (no charge)"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PARTIAL = "partial", "Partial"
        PAID = "paid", "Paid"
        VOID = "void", "Cancelled"

    class PaymentMethod(models.TextChoices):
        CASH = "cash", "Cash"
        GCASH = "gcash", "GCash"
        OTHER = "other", "Other"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="billing_records",
    )
    appointment = models.OneToOneField(
        "appointments.Appointment",
        on_delete=models.CASCADE,
        related_name="billing",
        null=True,
        blank=True,
    )
    description = models.CharField(max_length=255, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        blank=True,
        default="",
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "billing_records"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Bill #{self.id} — {self.patient.email}"

    @property
    def balance(self):
        return max(Decimal("0"), self.total_amount - self.amount_paid)

    _CANCELLED_NO_CHARGE_MARKERS = (
        "cancelled — reservation released",
        "cancelled - reservation released",
        "cancelled — no cancellation fee",
        "cancelled - no cancellation fee",
    )

    def is_voided_reservation(self):
        """Nothing collected on a cancelled hold or free cancellation. Not a free walk-in."""
        total = self.total_amount or Decimal("0")
        paid = self.amount_paid or Decimal("0")
        if total != Decimal("0") or paid != Decimal("0"):
            return False
        text = (self.description or "").lower()
        return any(marker in text for marker in self._CANCELLED_NO_CHARGE_MARKERS)

    def update_payment_status(self):
        if self.is_voided_reservation():
            self.payment_status = self.PaymentStatus.VOID
            return
        if self.amount_paid >= self.total_amount:
            self.payment_status = self.PaymentStatus.PAID
        elif self.amount_paid > 0:
            self.payment_status = self.PaymentStatus.PARTIAL
        else:
            self.payment_status = self.PaymentStatus.UNPAID

    def save(self, *args, **kwargs):
        self.update_payment_status()
        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            kwargs["update_fields"] = list(set(update_fields) | {"payment_status"})
        super().save(*args, **kwargs)


class DownPaymentRequest(models.Model):
    """Braces / orthodontic down payment approval workflow."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="down_payment_requests",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    description = models.CharField(max_length=255, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_down_payments",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    billing_record = models.ForeignKey(
        BillingRecord,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="down_payment_request",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "down_payment_requests"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Down payment #{self.id} — {self.patient.email} ({self.status})"


class ClinicPaymentConfig(models.Model):
    """Singleton clinic GCash details shown to patients when paying."""

    gcash_number = models.CharField(max_length=30, blank=True)
    gcash_account_name = models.CharField(max_length=150, blank=True)
    gcash_qr = models.ImageField(upload_to="payment/gcash/%Y/%m/", blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "clinic_payment_config"

    def __str__(self):
        return "Clinic payment configuration"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class PaymentSubmission(models.Model):
    """Patient-submitted GCash proof awaiting staff verification."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="payment_submissions",
    )
    billing_record = models.ForeignKey(
        BillingRecord,
        on_delete=models.CASCADE,
        related_name="payment_submissions",
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    reference_number = models.CharField(max_length=64)
    proof_image = models.ImageField(upload_to="payment/proofs/%Y/%m/")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_payment_submissions",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    ocr_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Amount read from receipt OCR at submit time (staff comparison).",
    )
    ocr_confidence = models.CharField(
        max_length=10,
        blank=True,
        default="",
        help_text="OCR confidence: high, medium, low, or none.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "payment_submissions"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment #{self.id} — {self.patient.email} ({self.status})"
