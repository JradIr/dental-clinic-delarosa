from rest_framework import serializers

from notifications.services import notify_appointment_confirmed, notify_braces_booked

from users.models import User

from .models import Appointment, WaitingListEntry
from .serializers import (
    AppointmentCreateSerializer,
    AppointmentSerializer,
    AppointmentUserSummarySerializer,
    ProcedureSerializer,
    WaitingListSerializer,
    _validate_dentist_user,
)
from .services import can_complete_appointment, can_mark_no_show_appointment, staff_visit_role


class PatientSummarySerializer(AppointmentUserSummarySerializer):
    class Meta(AppointmentUserSummarySerializer.Meta):
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone",
            "avatar_url",
            "role_slugs",
        ]


class StaffAppointmentSerializer(AppointmentSerializer):
    patient = PatientSummarySerializer(read_only=True)
    can_complete = serializers.SerializerMethodField()
    can_mark_no_show = serializers.SerializerMethodField()

    class Meta(AppointmentSerializer.Meta):
        fields = [
            *AppointmentSerializer.Meta.fields,
            "patient",
            "can_complete",
            "can_mark_no_show",
        ]
        read_only_fields = [
            *AppointmentSerializer.Meta.read_only_fields,
            "patient",
            "can_complete",
            "can_mark_no_show",
        ]

    def get_can_complete(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_complete_appointment(
            obj, user=user, role=staff_visit_role(request)
        )

    def get_can_mark_no_show(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        return can_mark_no_show_appointment(
            obj, user=user, role=staff_visit_role(request)
        )


class StaffAppointmentCreateSerializer(AppointmentCreateSerializer):
    patient_id = serializers.IntegerField()
    dentist_id = serializers.IntegerField(required=False, allow_null=True)

    def validate_dentist_id(self, value):
        return _validate_dentist_user(value)

    def validate_patient_id(self, value):
        try:
            user = User.objects.get(pk=value, deleted_at__isnull=True, is_active=True)
        except User.DoesNotExist as exc:
            raise serializers.ValidationError("Patient not found.") from exc
        if not user.is_patient_user:
            raise serializers.ValidationError("Selected user is not a patient account.")
        return value

    def create(self, validated_data):
        patient_id = validated_data.pop("patient_id")
        patient = User.objects.get(pk=patient_id)
        request = self.context["request"]
        original_user = request.user
        try:
            request.user = patient
            validated_data["_staff_created"] = True
            source = self.initial_data.get("booking_source") or Appointment.BookingSource.WALK_IN
            if source == Appointment.BookingSource.ONLINE:
                source = Appointment.BookingSource.WALK_IN
            validated_data["booking_source"] = source
            return super().create(validated_data)
        finally:
            request.user = original_user


class StaffAppointmentUpdateSerializer(serializers.ModelSerializer):
    dentist_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Appointment
        fields = ["status", "notes", "dentist_id"]

    def validate_dentist_id(self, value):
        return _validate_dentist_user(value)

    def validate_status(self, value):
        allowed = {choice[0] for choice in Appointment.Status.choices}
        if value not in allowed:
            raise serializers.ValidationError("Invalid status.")
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if value == Appointment.Status.COMPLETED:
            if not can_complete_appointment(self.instance, user=user):
                raise serializers.ValidationError(
                    "Only the dentist or admin can mark a visit complete, and only "
                    "after the appointment start time."
                )
        if value == Appointment.Status.NO_SHOW:
            if not can_mark_no_show_appointment(self.instance, user=user):
                raise serializers.ValidationError(
                    "A visit can be marked no-show only after the appointment "
                    "start time, or during the receptionist close window."
                )
        return value

    def update(self, instance, validated_data):
        if "dentist_id" in validated_data:
            instance.dentist = validated_data.pop("dentist_id")
        old_status = instance.status
        instance = super().update(instance, validated_data)
        if (
            old_status != instance.status
            and instance.status == Appointment.Status.CONFIRMED
        ):
            from billing.payment_services import confirm_cash_hold

            billing = getattr(instance, "billing", None)
            if (
                billing is not None
                and billing.payment_method == "cash"
                and (billing.amount_paid or 0) <= 0
            ):
                confirm_cash_hold(instance)
            else:
                notify_appointment_confirmed(instance)
            from .braces_schedule import activate_braces_monthly_schedule

            plan = activate_braces_monthly_schedule(instance)
            if plan is not None:
                notify_braces_booked(instance, plan.visits.count())
        if (
            old_status != instance.status
            and instance.status == Appointment.Status.NO_SHOW
        ):
            from billing.services import post_no_show_fee

            post_no_show_fee(instance)
        return instance


class StaffWaitingListSerializer(WaitingListSerializer):
    patient = PatientSummarySerializer(read_only=True)

    class Meta(WaitingListSerializer.Meta):
        fields = WaitingListSerializer.Meta.fields + ["patient"]
        read_only_fields = WaitingListSerializer.Meta.read_only_fields + ["patient"]
