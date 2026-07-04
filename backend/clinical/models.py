from django.conf import settings
from django.db import models


class TreatmentRecord(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="treatment_records",
    )
    title = models.CharField(max_length=200)
    procedure = models.CharField(max_length=200, blank=True)
    tooth_numbers = models.CharField(max_length=100, blank=True)
    notes = models.TextField(blank=True)
    treatment_date = models.DateField()
    dentist = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="treatments_as_dentist",
    )
    amount_charged = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    next_appointment_date = models.DateField(null=True, blank=True)
    billing_record = models.ForeignKey(
        "billing.BillingRecord",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="treatment_records",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="treatments_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "treatment_records"
        ordering = ["-treatment_date", "-created_at"]

    @property
    def display_procedure(self):
        return self.procedure or self.title


class OrthodonticRecord(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orthodontic_records",
    )
    phase = models.CharField(max_length=100, blank=True)
    progress_notes = models.TextField(blank=True)
    next_adjustment_date = models.DateField(null=True, blank=True)
    adjustment_interval_weeks = models.PositiveSmallIntegerField(null=True, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orthodontic_updates",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "orthodontic_records"
        ordering = ["-updated_at"]


class SurgicalRecord(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="surgical_records",
    )
    procedure_name = models.CharField(max_length=200)
    notes = models.TextField(blank=True)
    surgery_date = models.DateField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="surgical_records_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "surgical_records"
        ordering = ["-surgery_date", "-created_at"]


class PrescriptionRecord(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="prescription_records",
    )
    medication = models.CharField(max_length=200)
    dosage = models.CharField(max_length=100)
    instructions = models.TextField(blank=True)
    prescribed_date = models.DateField()
    prescribed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="prescriptions_written",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "prescription_records"
        ordering = ["-prescribed_date", "-created_at"]


class DentalChart(models.Model):
    """Interactive dental record chart — tooth markings and clinical screenings."""

    patient = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="dental_chart",
    )
    tooth_markings = models.JSONField(default=dict, blank=True)
    periodontal = models.JSONField(default=dict, blank=True)
    occlusion = models.JSONField(default=dict, blank=True)
    appliances = models.JSONField(default=dict, blank=True)
    tmd = models.JSONField(default=dict, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dental_charts_updated",
    )
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "dental_charts"


class InformedConsentRecord(models.Model):
    """Patient or guardian signed informed consent."""

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="informed_consents",
    )
    signer_name = models.CharField(max_length=200)
    guardian_name = models.CharField(max_length=200, blank=True)
    patient_signature = models.ImageField(upload_to="consent/signatures/%Y/%m/")
    dentist_signature = models.ImageField(
        upload_to="consent/dentist/%Y/%m/", blank=True
    )
    witnessed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="witnessed_consents",
    )
    signed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "informed_consent_records"
        ordering = ["-signed_at"]
