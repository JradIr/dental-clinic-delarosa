from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone


class ClinicSetting(models.Model):
    key = models.CharField(max_length=100, unique=True)
    value = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "clinic_settings"

    def __str__(self):
        return self.key


class Procedure(models.Model):
    class Category(models.TextChoices):
        MINOR = "minor", "Minor (30 min – 1 hr)"
        ORTHODONTIC = "orthodontic", "Orthodontic adjustment (45 min – 1 hr)"
        MAJOR = "major", "Major (1 – 3 hrs)"

    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=150, unique=True)
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.MINOR,
    )
    duration_minutes = models.PositiveIntegerField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    initial_payment = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "procedures"
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProcedurePackage(models.Model):
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=150, unique=True)
    description = models.TextField(blank=True)
    procedures = models.ManyToManyField(Procedure, related_name="packages")
    package_price = models.DecimalField(max_digits=10, decimal_places=2)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "procedure_packages"
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def total_duration_minutes(self):
        from .durations import scheduled_duration_minutes

        return sum(
            scheduled_duration_minutes(p)
            for p in self.procedures.filter(is_active=True)
        )


class Appointment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PENCIL_BOOKED = "pencil_booked", "Pencil (temporary)"
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"
        COMPLETED = "completed", "Completed"
        NO_SHOW = "no_show", "No Show"

    class BookingType(models.TextChoices):
        PAID = "paid", "Book Now (Pay)"
        PENCIL = "pencil", "Pencil (temporary) hold"

    class BookingSource(models.TextChoices):
        ONLINE = "online", "Online"
        WALK_IN = "walk_in", "Walk-in"
        EMERGENCY = "emergency", "Emergency"

    class CancellationReason(models.TextChoices):
        SCHEDULE_CONFLICT = "schedule_conflict", "Schedule conflict"
        NO_LONGER_NEEDED = "no_longer_needed", "No longer need treatment"
        FINANCIAL = "financial", "Financial reasons"
        OTHER_CLINIC = "other_clinic", "Found another clinic"
        HEALTH_EMERGENCY = "health_emergency", "Health / emergency"
        OTHER = "other", "Other"
        HOLD_EXPIRED = "hold_expired", "Expired — not paid in time"
        CASH_NOT_CONFIRMED = (
            "cash_not_confirmed",
            "Cash was not confirmed before the visit",
        )

    class RescheduleReason(models.TextChoices):
        SCHEDULE_CONFLICT = "schedule_conflict", "Schedule conflict"
        NO_LONGER_NEEDED = "no_longer_needed", "No longer need treatment"
        FINANCIAL = "financial", "Financial reasons"
        OTHER_CLINIC = "other_clinic", "Found another clinic"
        HEALTH_EMERGENCY = "health_emergency", "Health / emergency"
        OTHER = "other", "Other"

    ACTIVE_STATUSES = (
        Status.PENDING,
        Status.PENCIL_BOOKED,
        Status.CONFIRMED,
    )

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="appointments",
    )
    dentist = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dentist_appointments",
    )
    appointment_date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENCIL_BOOKED,
    )
    booking_type = models.CharField(
        max_length=20,
        choices=BookingType.choices,
        default=BookingType.PENCIL,
    )
    booking_source = models.CharField(
        max_length=20,
        choices=BookingSource.choices,
        default=BookingSource.ONLINE,
    )
    procedures = models.ManyToManyField(Procedure, related_name="appointments")
    total_duration_minutes = models.PositiveIntegerField(default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    series_role = models.CharField(max_length=20, blank=True, default="")
    notes = models.TextField(blank=True)
    pencil_expires_at = models.DateTimeField(null=True, blank=True)
    cancellation_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )
    cancellation_reason = models.CharField(
        max_length=40,
        choices=CancellationReason.choices,
        blank=True,
    )
    cancellation_details = models.TextField(blank=True)
    reschedule_reason = models.CharField(
        max_length=40,
        choices=RescheduleReason.choices,
        blank=True,
    )
    reschedule_details = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "appointments"
        ordering = ["-appointment_date", "-start_time"]
        indexes = [
            models.Index(fields=["appointment_date", "start_time"]),
            models.Index(fields=["patient", "status"]),
            models.Index(
                fields=["dentist", "appointment_date"],
                name="appointment_dentist_0a1b2c_idx",
            ),
        ]

    def __str__(self):
        return f"{self.patient.email} — {self.appointment_date} {self.start_time}"

    @property
    def is_active(self):
        return self.status in self.ACTIVE_STATUSES

    def set_pencil_expiry(self):
        from .clinic_config import unpaid_hold_expires_at

        self.pencil_expires_at = unpaid_hold_expires_at()

    def expire_pencil_if_needed(self):
        """Cancel this unpaid hold if the 4-hour window or the slot time has passed."""
        from .services import cancel_unpaid_hold_if_due

        return cancel_unpaid_hold_if_due(self)

    def get_pending_change_request(self):
        cached = getattr(self, "_prefetched_objects_cache", {}).get("change_requests")
        if cached is not None:
            for request in cached:
                if request.status == AppointmentChangeRequest.Status.PENDING:
                    return request
            return None
        return self.change_requests.filter(
            status=AppointmentChangeRequest.Status.PENDING
        ).first()

    def get_cancellation_summary(self):
        if not self.cancellation_reason:
            return ""
        label = self.get_cancellation_reason_display()
        details = (self.cancellation_details or "").strip()
        if details:
            return f"{label}: {details}"
        return label

    def get_reschedule_summary(self):
        if not self.reschedule_reason:
            return ""
        label = self.get_reschedule_reason_display()
        details = (self.reschedule_details or "").strip()
        if details:
            return f"{label}: {details}"
        return label


class BracesPlan(models.Model):
    """Three-year monthly braces series opened by the first visit."""

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="braces_plans",
    )
    procedure = models.ForeignKey(
        Procedure,
        on_delete=models.CASCADE,
        related_name="braces_plans",
    )
    first_appointment = models.OneToOneField(
        Appointment,
        on_delete=models.CASCADE,
        related_name="braces_plan",
    )
    orthodontics_price = models.DecimalField(max_digits=10, decimal_places=2)
    initial_payment = models.DecimalField(max_digits=10, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "braces_plans"
        ordering = ["-created_at"]


class BracesPlanVisit(models.Model):
    class Status(models.TextChoices):
        BOOKED = "booked", "Booked"
        SKIPPED = "skipped", "Skipped"

    plan = models.ForeignKey(
        BracesPlan,
        on_delete=models.CASCADE,
        related_name="visits",
    )
    month_offset = models.PositiveIntegerField()
    visit_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices)
    skip_reason = models.CharField(max_length=255, blank=True)
    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="braces_plan_visits",
    )

    class Meta:
        db_table = "braces_plan_visits"
        ordering = ["month_offset"]
        constraints = [
            models.UniqueConstraint(
                fields=["plan", "month_offset"],
                name="braces_plan_visit_month",
            )
        ]


class AppointmentChangeRequest(models.Model):
    class RequestType(models.TextChoices):
        CANCEL = "cancel", "Cancel"
        RESCHEDULE = "reschedule", "Reschedule"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        DECLINED = "declined", "Declined"

    appointment = models.ForeignKey(
        Appointment,
        on_delete=models.CASCADE,
        related_name="change_requests",
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="appointment_change_requests",
    )
    request_type = models.CharField(max_length=20, choices=RequestType.choices)
    reason = models.TextField()
    requested_date = models.DateField(null=True, blank=True)
    requested_start_time = models.TimeField(null=True, blank=True)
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
        related_name="reviewed_appointment_change_requests",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "appointment_change_requests"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["appointment"],
                condition=models.Q(status="pending"),
                name="one_open_change_request_per_appointment",
            )
        ]

    def __str__(self):
        return f"{self.request_type} {self.appointment_id} ({self.status})"


class ClinicClosure(models.Model):
    closed_date = models.DateField(unique=True)
    reason = models.CharField(max_length=120)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="clinic_closures",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "clinic_closures"
        ordering = ["closed_date"]

    def __str__(self):
        return f"{self.closed_date}: {self.reason}"


class WaitingListEntry(models.Model):
    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="waiting_list_entries",
    )
    preferred_date = models.DateField(null=True, blank=True)
    preferred_start_time = models.TimeField(null=True, blank=True)
    procedures = models.ManyToManyField(Procedure, related_name="waiting_list_entries")
    notes = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    suggested_for_date = models.DateField(
        null=True,
        blank=True,
        help_text="Date of an open slot this entry is recommended for",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "waiting_list_entries"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Waiting: {self.patient.email}"
