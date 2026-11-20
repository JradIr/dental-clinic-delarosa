from datetime import datetime, time, timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from notifications.services import (
    notify_appointment_cancelled,
    notify_appointment_confirmed,
    notify_braces_booked,
)
from notifications.services import notify_cash_pencil_booking, notify_gcash_pencil_booking

from users.models import Role, User
from users.patient_account import patient_booking_profile_incomplete_message

from .braces_schedule import (
    attach_braces_schedule,
    booking_procedure_selection_error,
    braces_booking_total,
    braces_procedure_in,
)
from .models import (
    Appointment,
    AppointmentChangeRequest,
    BracesPlanVisit,
    Procedure,
    ProcedurePackage,
    WaitingListEntry,
)
from .durations import scheduled_duration_minutes
from .services import (
    SlotUnavailableError,
    _as_clock,
    assert_slot_available,
    calculate_cancellation_fee,
    check_patient_can_book_online,
    check_phone_has_unpaid_online_hold,
    clinic_unavailable_message,
    count_active_waiting_for_slot,
    generate_time_slots,
    get_slots_meta,
    is_daily_capacity_full,
    ordinary_booking_window_message,
    resolve_booking_selection,
    user_must_stay_in_ordinary_booking_window,
    WAITING_LIST_SAME_SLOT_CAP,
    WAITING_LIST_SLOT_FULL_MESSAGE,
)


class ProcedureSerializer(serializers.ModelSerializer):
    duration_hours = serializers.SerializerMethodField()

    class Meta:
        model = Procedure
        fields = [
            "id",
            "name",
            "slug",
            "category",
            "duration_minutes",
            "duration_hours",
            "price",
            "initial_payment",
        ]

    def get_duration_hours(self, obj):
        hours = scheduled_duration_minutes(obj) / 60
        return int(hours) if hours == int(hours) else hours

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["duration_minutes"] = scheduled_duration_minutes(instance)
        return data


class ProcedurePackageSerializer(serializers.ModelSerializer):
    procedures = ProcedureSerializer(many=True, read_only=True)
    total_duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = ProcedurePackage
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "procedures",
            "package_price",
            "total_duration_minutes",
        ]

    def get_total_duration_minutes(self, obj):
        return obj.total_duration_minutes


class AppointmentUserSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    avatar_url = serializers.SerializerMethodField()
    role_slugs = serializers.ListField(child=serializers.CharField(), read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "avatar_url",
            "role_slugs",
        ]

    def get_avatar_url(self, obj):
        from users.serializers_dentist import resolve_user_avatar_url

        return resolve_user_avatar_url(obj, self.context.get("request"))


def _validate_dentist_user(user_id):
    if user_id is None:
        return None
    try:
        user = User.objects.get(pk=user_id, deleted_at__isnull=True, is_active=True)
    except User.DoesNotExist as exc:
        raise serializers.ValidationError("Dentist not found.") from exc
    if not user.user_roles.filter(role__slug=Role.DENTIST).exists():
        raise serializers.ValidationError("Selected user is not a dentist.")
    return user


class AppointmentChangeRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppointmentChangeRequest
        fields = [
            "id",
            "request_type",
            "reason",
            "requested_date",
            "requested_start_time",
            "status",
            "created_at",
        ]
        read_only_fields = fields


class AppointmentChangeRequestCreateSerializer(serializers.Serializer):
    request_type = serializers.ChoiceField(
        choices=AppointmentChangeRequest.RequestType.choices
    )
    reason = serializers.CharField(max_length=500)
    requested_date = serializers.DateField(required=False, allow_null=True)
    requested_start_time = serializers.TimeField(required=False, allow_null=True)


class BracesScheduleSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    orthodontics_price = serializers.DecimalField(max_digits=10, decimal_places=2)
    initial_payment = serializers.DecimalField(max_digits=10, decimal_places=2)
    booked = serializers.SerializerMethodField()
    skipped = serializers.SerializerMethodField()

    def get_booked(self, plan):
        rows = []
        for visit in plan.visits.all():
            if visit.status != BracesPlanVisit.Status.BOOKED or not visit.visit_date:
                continue
            appointment = visit.appointment
            if appointment is not None and appointment.status not in Appointment.ACTIVE_STATUSES:
                continue
            start = None
            duration = None
            pending = None
            if appointment is not None:
                if appointment.start_time:
                    start = appointment.start_time.strftime("%H:%M")
                duration = appointment.total_duration_minutes
                pending_obj = appointment.get_pending_change_request()
                if pending_obj is not None:
                    pending = AppointmentChangeRequestSerializer(pending_obj).data
            rows.append(
                {
                    "date": visit.visit_date.isoformat(),
                    "appointment_id": visit.appointment_id,
                    "start_time": start,
                    "total_duration_minutes": duration,
                    "pending_change_request": pending,
                }
            )
        return rows

    def get_skipped(self, plan):
        rows = []
        for visit in plan.visits.all():
            if visit.status != BracesPlanVisit.Status.SKIPPED:
                continue
            rows.append(
                {
                    "date": visit.visit_date.isoformat() if visit.visit_date else None,
                    "reason": visit.skip_reason,
                }
            )
        return rows


class AppointmentSerializer(serializers.ModelSerializer):
    procedures = ProcedureSerializer(many=True, read_only=True)
    procedure_ids = serializers.PrimaryKeyRelatedField(
        queryset=Procedure.objects.filter(is_active=True),
        source="procedures",
        many=True,
        write_only=True,
        required=False,
    )
    dentist = AppointmentUserSummarySerializer(read_only=True)
    is_active = serializers.BooleanField(read_only=True)
    cancellation_reason_label = serializers.SerializerMethodField()
    reschedule_reason_label = serializers.SerializerMethodField()
    braces_schedule = serializers.SerializerMethodField()
    cash_awaiting_confirmation = serializers.SerializerMethodField()
    pending_change_request = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = [
            "id",
            "appointment_date",
            "start_time",
            "end_time",
            "status",
            "booking_type",
            "booking_source",
            "procedures",
            "procedure_ids",
            "dentist",
            "total_duration_minutes",
            "total_amount",
            "notes",
            "pencil_expires_at",
            "cancellation_fee",
            "cancellation_reason",
            "cancellation_details",
            "cancellation_reason_label",
            "reschedule_reason",
            "reschedule_details",
            "reschedule_reason_label",
            "is_active",
            "series_role",
            "braces_schedule",
            "cash_awaiting_confirmation",
            "pending_change_request",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "end_time",
            "status",
            "total_duration_minutes",
            "total_amount",
            "pencil_expires_at",
            "cancellation_fee",
            "cancellation_reason",
            "cancellation_details",
            "reschedule_reason",
            "reschedule_details",
            "series_role",
            "braces_schedule",
            "pending_change_request",
            "created_at",
        ]

    def get_cancellation_reason_label(self, obj):
        if not obj.cancellation_reason:
            return ""
        return obj.get_cancellation_reason_display()

    def get_reschedule_reason_label(self, obj):
        if not obj.reschedule_reason:
            return ""
        return obj.get_reschedule_reason_display()

    def get_braces_schedule(self, obj):
        plan = getattr(obj, "braces_plan", None)
        if plan is None:
            return None
        return BracesScheduleSerializer(plan).data
    def get_pending_change_request(self, obj):
        pending = obj.get_pending_change_request()
        if pending is None:
            return None
        return AppointmentChangeRequestSerializer(pending).data

    def get_cash_awaiting_confirmation(self, obj):
        billing = getattr(obj, "billing", None)
        if billing is None:
            return False
        return (
            obj.status in (Appointment.Status.PENDING, Appointment.Status.PENCIL_BOOKED)
            and billing.payment_method == "cash"
            and (billing.amount_paid or 0) <= 0
        )


class AppointmentCancelSerializer(serializers.Serializer):
    cancellation_reason = serializers.ChoiceField(
        choices=[
            choice
            for choice in Appointment.CancellationReason.choices
            if choice[0]
            not in (
                Appointment.CancellationReason.HOLD_EXPIRED,
                Appointment.CancellationReason.CASH_NOT_CONFIRMED,
            )
        ],
    )
    cancellation_details = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=1000,
        default="",
    )

    def validate(self, attrs):
        reason = attrs.get("cancellation_reason")
        details = (attrs.get("cancellation_details") or "").strip()
        if reason == Appointment.CancellationReason.OTHER and not details:
            raise serializers.ValidationError(
                {
                    "cancellation_details": (
                        "Please provide details when selecting Other."
                    )
                }
            )
        attrs["cancellation_details"] = details
        return attrs


class AppointmentCreateSerializer(serializers.Serializer):
    appointment_date = serializers.DateField()
    start_time = serializers.TimeField()
    procedure_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        default=list,
    )
    package_id = serializers.IntegerField(required=False, allow_null=True)
    booking_type = serializers.ChoiceField(
        choices=Appointment.BookingType.choices,
        default=Appointment.BookingType.PENCIL,
    )
    booking_source = serializers.ChoiceField(
        choices=Appointment.BookingSource.choices,
        default=Appointment.BookingSource.ONLINE,
        required=False,
    )
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    dentist_id = serializers.IntegerField(required=False, allow_null=True)
    payment_method = serializers.ChoiceField(
        choices=(("cash", "Cash"), ("gcash", "GCash")),
        required=False,
        default="gcash",
    )

    def validate_dentist_id(self, value):
        return _validate_dentist_user(value)

    def validate(self, attrs):
        user = self.context["request"].user

        booking_type = attrs.get("booking_type", Appointment.BookingType.PENCIL)
        payment_method = attrs.get("payment_method", "gcash")
        is_staff = user.is_superuser or user.is_clinic_staff
        if not is_staff:
            # Patients book an unpaid pencil hold, then choose GCash or cash on the visit.
            attrs["booking_type"] = Appointment.BookingType.PENCIL
            attrs["_pay_cash"] = False
        else:
            pay_cash = (
                payment_method == "cash" or booking_type == Appointment.BookingType.PAID
            )
            attrs["_pay_cash"] = pay_cash
            if pay_cash:
                attrs["booking_type"] = Appointment.BookingType.PENCIL

        # Online patients only: require phone + DOB (staff bookings exempt).
        if not (user.is_superuser or user.is_clinic_staff):
            profile_error = patient_booking_profile_incomplete_message(user)
            if profile_error:
                raise serializers.ValidationError(profile_error)

        # Online patients only: one unpaid pencil hold at a time (staff bookings exempt).
        # Confirmed future visits do not block another booking; slot overlap still does.
        if not (user.is_superuser or user.is_clinic_staff):
            attrs["_enforce_online_booking_cap"] = True
            block_message = check_patient_can_book_online(user)
            if block_message:
                raise serializers.ValidationError(block_message)
            phone_block = check_phone_has_unpaid_online_hold(user.phone)
            if phone_block:
                raise serializers.ValidationError(phone_block)

        package_id = attrs.get("package_id")
        procedure_ids = attrs.get("procedure_ids") or []

        if package_id and procedure_ids:
            raise serializers.ValidationError(
                "Provide either package_id or procedure_ids, not both."
            )
        if not package_id and not procedure_ids:
            raise serializers.ValidationError(
                "Select a package or at least one procedure."
            )

        resolved = resolve_booking_selection(
            procedure_ids=procedure_ids if not package_id else None,
            package_id=package_id,
        )
        if not resolved:
            field = "package_id" if package_id else "procedure_ids"
            raise serializers.ValidationError(
                {field: "One or more items are invalid or inactive."}
            )

        mix_error = booking_procedure_selection_error(resolved["procedures"])
        if mix_error:
            field = "package_id" if package_id else "procedure_ids"
            raise serializers.ValidationError({field: mix_error})

        appt_date = attrs["appointment_date"]
        if appt_date < timezone.localdate():
            raise serializers.ValidationError(
                {"appointment_date": "Cannot book a date in the past."}
            )
        if user_must_stay_in_ordinary_booking_window(user):
            window_error = ordinary_booking_window_message(appt_date)
            if window_error:
                raise serializers.ValidationError(
                    {"appointment_date": window_error}
                )
        closed_message = clinic_unavailable_message(appt_date)
        if closed_message:
            raise serializers.ValidationError(
                {"appointment_date": closed_message}
            )
        if is_daily_capacity_full(appt_date):
            raise serializers.ValidationError(
                {"appointment_date": "This day is fully booked. Join the waiting list."}
            )

        procedures = resolved["procedures"]
        duration = resolved["duration_minutes"]
        start_time = attrs["start_time"]
        slots = generate_time_slots(appt_date, duration)
        start_str = start_time.strftime("%H:%M") if isinstance(start_time, time) else start_time
        valid_starts = {s["start_time"] for s in slots}
        if start_str not in valid_starts:
            raise serializers.ValidationError(
                {"start_time": "Selected time slot is not available."}
            )

        end_dt = datetime.combine(appt_date, start_time) + timedelta(
            minutes=duration
        )
        attrs["procedures"] = procedures
        attrs["total_duration_minutes"] = duration
        attrs["total_amount"] = braces_booking_total(
            procedures,
            resolved["total_amount"],
            package=resolved.get("package"),
        )
        attrs["end_time"] = end_dt.time()
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user
        procedures = validated_data.pop("procedures")
        validated_data.pop("procedure_ids", None)
        validated_data.pop("package_id", None)
        dentist = validated_data.pop("dentist_id", None)
        booking_type = validated_data.pop("booking_type")
        booking_source = validated_data.pop(
            "booking_source", Appointment.BookingSource.ONLINE
        )
        total_duration = validated_data.pop("total_duration_minutes")
        total_amount = validated_data.pop("total_amount")
        end_time = validated_data.pop("end_time")
        validated_data.pop("payment_method", None)
        pay_cash = validated_data.pop("_pay_cash", False)
        enforce_booking_cap = validated_data.pop("_enforce_online_booking_cap", False)
        staff_created = validated_data.pop("_staff_created", False)
        appt_date = validated_data["appointment_date"]
        start_time = validated_data["start_time"]

        try:
            assert_slot_available(appt_date, start_time, end_time)
        except SlotUnavailableError as exc:
            raise serializers.ValidationError({exc.field: exc.message}) from exc

        status = Appointment.Status.PENCIL_BOOKED
        if pay_cash:
            booking_type = Appointment.BookingType.PENCIL

        if enforce_booking_cap:
            block_message = check_patient_can_book_online(user, lock=True)
            if block_message:
                raise serializers.ValidationError(block_message)
            phone_block = check_phone_has_unpaid_online_hold(user.phone)
            if phone_block:
                raise serializers.ValidationError(phone_block)

        appointment = Appointment.objects.create(
            patient=user,
            dentist=dentist,
            booking_type=booking_type,
            booking_source=booking_source,
            status=status,
            total_duration_minutes=total_duration,
            total_amount=total_amount,
            end_time=end_time,
            **validated_data,
        )
        appointment.procedures.set(procedures)

        if staff_created:
            appointment.pencil_expires_at = None
            appointment.save(update_fields=["pencil_expires_at"])
            if pay_cash:
                notify_cash_pencil_booking(appointment)
            else:
                notify_gcash_pencil_booking(appointment)
        else:
            appointment.set_pencil_expiry()
            appointment.save(update_fields=["pencil_expires_at"])
            notify_gcash_pencil_booking(appointment)

        from billing.models import BillingRecord

        BillingRecord.objects.create(
            patient=user,
            appointment=appointment,
            description=(
                "Braces initial payment" if braces_procedure_in(procedures) else ""
            ),
            total_amount=total_amount,
            amount_paid=0,
            payment_method=(
                BillingRecord.PaymentMethod.CASH if pay_cash else ""
            ),
        )
        plan = attach_braces_schedule(appointment, procedures)
        if plan is not None:
            notify_braces_booked(appointment, plan.visits.count())

        return appointment


class AppointmentRescheduleSerializer(serializers.Serializer):
    appointment_date = serializers.DateField()
    start_time = serializers.TimeField()
    reschedule_reason = serializers.ChoiceField(
        choices=Appointment.RescheduleReason.choices,
        required=False,
        allow_blank=True,
        default="",
    )
    reschedule_details = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=1000,
        default="",
    )

    def validate(self, attrs):
        appointment = self.context["appointment"]
        if self.context.get("require_reschedule_reason", True):
            reason = attrs.get("reschedule_reason")
            details = (attrs.get("reschedule_details") or "").strip()
            if not reason:
                raise serializers.ValidationError(
                    {"reschedule_reason": "This field is required."}
                )
            if reason == Appointment.RescheduleReason.OTHER and not details:
                raise serializers.ValidationError(
                    {
                        "reschedule_details": (
                            "Please provide details when selecting Other."
                        )
                    }
                )
            attrs["reschedule_details"] = details

        appt_date = attrs["appointment_date"]
        if appt_date < timezone.localdate():
            raise serializers.ValidationError(
                {"appointment_date": "Cannot reschedule to a past date."}
            )
        request = self.context.get("request")
        user = getattr(request, "user", None) if request else None
        if self.context.get("enforce_ordinary_booking_window") or (
            user_must_stay_in_ordinary_booking_window(user)
        ):
            window_error = ordinary_booking_window_message(appt_date)
            if window_error:
                raise serializers.ValidationError(
                    {"appointment_date": window_error}
                )
        closed_message = clinic_unavailable_message(appt_date)
        if closed_message:
            raise serializers.ValidationError(
                {"appointment_date": closed_message}
            )

        duration = appointment.total_duration_minutes
        slots = generate_time_slots(appt_date, duration)
        start_time = attrs["start_time"]
        start_str = start_time.strftime("%H:%M")
        if start_str not in {s["start_time"] for s in slots}:
            raise serializers.ValidationError(
                {"start_time": "Selected time slot is not available."}
            )

        end_dt = datetime.combine(appt_date, start_time) + timedelta(
            minutes=duration
        )
        attrs["end_time"] = end_dt.time()
        return attrs

    @transaction.atomic
    def save_reschedule(self, appointment):
        appt_date = self.validated_data["appointment_date"]
        start_time = self.validated_data["start_time"]
        end_time = self.validated_data["end_time"]

        try:
            assert_slot_available(
                appt_date,
                start_time,
                end_time,
                exclude_appointment_id=appointment.pk,
            )
        except SlotUnavailableError as exc:
            raise serializers.ValidationError({exc.field: exc.message}) from exc

        appointment.appointment_date = appt_date
        appointment.start_time = start_time
        appointment.end_time = end_time
        update_fields = [
            "appointment_date",
            "start_time",
            "end_time",
            "updated_at",
        ]
        reason = self.validated_data.get("reschedule_reason") or ""
        if reason:
            appointment.reschedule_reason = reason
            appointment.reschedule_details = (
                self.validated_data.get("reschedule_details") or ""
            )
            update_fields.extend(["reschedule_reason", "reschedule_details"])
        appointment.save(update_fields=update_fields)
        BracesPlanVisit.objects.filter(appointment=appointment).update(
            visit_date=appt_date
        )
        return appointment


class WaitingListSerializer(serializers.ModelSerializer):
    procedures = ProcedureSerializer(many=True, read_only=True)
    procedure_ids = serializers.PrimaryKeyRelatedField(
        queryset=Procedure.objects.filter(is_active=True),
        source="procedures",
        many=True,
        write_only=True,
        required=False,
    )
    is_suggested = serializers.SerializerMethodField()

    class Meta:
        model = WaitingListEntry
        fields = [
            "id",
            "preferred_date",
            "preferred_start_time",
            "procedures",
            "procedure_ids",
            "notes",
            "is_active",
            "suggested_for_date",
            "is_suggested",
            "created_at",
        ]
        read_only_fields = ["id", "is_active", "suggested_for_date", "is_suggested", "created_at"]

    def validate(self, attrs):
        preferred_date = attrs.get(
            "preferred_date", getattr(self.instance, "preferred_date", None)
        )
        preferred_start = attrs.get(
            "preferred_start_time", getattr(self.instance, "preferred_start_time", None)
        )
        errors = {}
        if not preferred_date:
            errors["preferred_date"] = "Choose a preferred date."
        if not preferred_start:
            errors["preferred_start_time"] = "Choose a preferred start time."
        if preferred_date:
            window_error = ordinary_booking_window_message(preferred_date)
            if window_error:
                errors["preferred_date"] = window_error
            closed_message = clinic_unavailable_message(preferred_date)
            if closed_message:
                errors["preferred_date"] = closed_message
        if errors:
            raise serializers.ValidationError(errors)

        request = self.context.get("request")
        patient = getattr(request, "user", None) if request else None
        if patient is None or not getattr(patient, "is_authenticated", False):
            return attrs

        active = WaitingListEntry.objects.filter(patient=patient, is_active=True)
        if self.instance is not None:
            active = active.exclude(pk=self.instance.pk)
        if active.exists():
            raise serializers.ValidationError(
                "You already have an active waiting-list request. "
                "Leave it before joining again."
            )

        waiting_for_slot = count_active_waiting_for_slot(
            preferred_date,
            preferred_start,
            exclude_pk=getattr(self.instance, "pk", None),
        )
        if waiting_for_slot >= WAITING_LIST_SAME_SLOT_CAP:
            raise serializers.ValidationError(WAITING_LIST_SLOT_FULL_MESSAGE)

        wanted = _as_clock(preferred_start)
        requested_ids = {procedure.pk for procedure in attrs.get("procedures", [])}
        if not requested_ids and self.instance is not None:
            requested_ids = set(self.instance.procedures.values_list("id", flat=True))
        held = Appointment.objects.filter(
            patient=patient,
            appointment_date=preferred_date,
            status__in=Appointment.ACTIVE_STATUSES,
        ).prefetch_related("procedures")
        for visit in held:
            if _as_clock(visit.start_time) != wanted:
                continue
            held_ids = set(visit.procedures.values_list("id", flat=True))
            if requested_ids and held_ids and requested_ids.intersection(held_ids):
                raise serializers.ValidationError(
                    {
                        "preferred_start_time": (
                            "You already have a visit for this procedure "
                            "at this date and start time."
                        )
                    }
                )
        return attrs

    def get_is_suggested(self, obj):
        return obj.suggested_for_date is not None


class AvailableSlotsSerializer(serializers.Serializer):
    date = serializers.DateField()
    duration_minutes = serializers.IntegerField(min_value=1, default=60)

    def validate_date(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("Cannot view past dates.")
        closed_message = clinic_unavailable_message(value)
        if closed_message:
            raise serializers.ValidationError(closed_message)
        return value


class ClinicClosureSerializer(serializers.Serializer):
    date = serializers.DateField()
    reason = serializers.CharField(max_length=120)

    def validate_reason(self, value):
        text = (value or "").strip()
        if not text:
            raise serializers.ValidationError(
                "Enter a short reason, such as holiday, outing, or birthday."
            )
        return text

    def validate_date(self, value):
        from .clinic_config import weekday_clinic_day

        if not weekday_clinic_day(value):
            raise serializers.ValidationError(
                "Sunday stays closed and cannot be changed from this control."
            )
        return value
