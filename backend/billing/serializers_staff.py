from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from users.models import User

from .models import BillingRecord
from .serializers import BillingRecordSerializer

BRACES_KEYWORDS = ("braces", "orthodontic", "down payment", "down-payment")


class PatientSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "phone"]


class StaffBillingRecordSerializer(BillingRecordSerializer):
    patient = PatientSummarySerializer(read_only=True)
    balance = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)

    class Meta(BillingRecordSerializer.Meta):
        fields = BillingRecordSerializer.Meta.fields + ["patient"]
        read_only_fields = ["payment_status", "created_at"]


class StaffBillingAmountMixin:
    def validate_total_amount(self, value):
        if value < Decimal("0"):
            raise serializers.ValidationError("Total amount cannot be negative.")
        return value

    def validate_amount_paid(self, value):
        if value < Decimal("0"):
            raise serializers.ValidationError("Amount paid cannot be negative.")
        return value

    def validate_billing_amounts(self, attrs, instance=None):
        total = attrs.get(
            "total_amount",
            instance.total_amount if instance else Decimal("0"),
        )
        paid = attrs.get(
            "amount_paid",
            instance.amount_paid if instance else Decimal("0"),
        )
        if paid > total:
            raise serializers.ValidationError(
                {"amount_paid": "Amount paid cannot exceed total amount."}
            )
        return attrs

    def validate_payment_method_when_paid(self, attrs, instance=None):
        total = Decimal(
            str(
                attrs.get(
                    "total_amount",
                    instance.total_amount if instance else Decimal("0"),
                )
            )
        )
        paid = Decimal(
            str(
                attrs.get(
                    "amount_paid",
                    instance.amount_paid if instance else Decimal("0"),
                )
            )
        )
        method = attrs.get(
            "payment_method",
            instance.payment_method if instance else "",
        )
        status = attrs.get(
            "payment_status",
            instance.payment_status if instance else BillingRecord.PaymentStatus.UNPAID,
        )
        is_fully_paid = total > 0 and paid >= total
        is_marked_paid = status == BillingRecord.PaymentStatus.PAID
        if (is_fully_paid or is_marked_paid) and not method:
            raise serializers.ValidationError(
                {
                    "payment_method": (
                        "Select a payment method when the bill is fully paid."
                    )
                }
            )
        return attrs


class StaffBillingRecordCreateSerializer(StaffBillingAmountMixin, serializers.ModelSerializer):
    patient_id = serializers.IntegerField()
    appointment_id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = BillingRecord
        fields = [
            "patient_id",
            "appointment_id",
            "description",
            "total_amount",
            "amount_paid",
            "payment_method",
        ]

    def validate_patient_id(self, value):
        try:
            user = User.objects.get(pk=value, deleted_at__isnull=True, is_active=True)
        except User.DoesNotExist as exc:
            raise serializers.ValidationError("Patient not found.") from exc
        if not user.is_patient_user:
            raise serializers.ValidationError("Selected user is not a patient account.")
        return value

    def validate(self, attrs):
        desc = (attrs.get("description") or "").lower()
        if any(keyword in desc for keyword in BRACES_KEYWORDS):
            raise serializers.ValidationError(
                {
                    "description": (
                        "Braces and down payments must use the approval workflow."
                    )
                }
            )

        appointment_id = attrs.get("appointment_id")
        if appointment_id:
            from appointments.models import Appointment

            patient_id = attrs["patient_id"]
            if not Appointment.objects.filter(
                pk=appointment_id,
                patient_id=patient_id,
            ).exists():
                raise serializers.ValidationError(
                    {"appointment_id": "Appointment not found for this patient."}
                )

        attrs = self.validate_billing_amounts(attrs)
        return self.validate_payment_method_when_paid(attrs)

    def create(self, validated_data):
        patient_id = validated_data.pop("patient_id")
        appointment_id = validated_data.pop("appointment_id", None)
        return BillingRecord.objects.create(
            patient_id=patient_id,
            appointment_id=appointment_id,
            **validated_data,
        )


class StaffBillingRecordUpdateSerializer(StaffBillingAmountMixin, serializers.ModelSerializer):
    class Meta:
        model = BillingRecord
        fields = ["description", "total_amount", "amount_paid", "payment_method", "payment_status"]

    def validate_payment_method(self, value):
        if value == "":
            return value
        allowed = {choice[0] for choice in BillingRecord.PaymentMethod.choices}
        if value not in allowed:
            raise serializers.ValidationError("Invalid payment method.")
        return value

    def validate_payment_status(self, value):
        allowed = {choice[0] for choice in BillingRecord.PaymentStatus.choices}
        if value not in allowed:
            raise serializers.ValidationError("Invalid payment status.")
        return value

    def validate(self, attrs):
        attrs = self.validate_billing_amounts(attrs, instance=self.instance)
        return self.validate_payment_method_when_paid(attrs, instance=self.instance)

    def update(self, instance, validated_data):
        from .payment_services import confirm_pencil_appointment_if_paid

        requested_status = validated_data.get("payment_status")
        with transaction.atomic():
            instance = super().update(instance, validated_data)
            instance.refresh_from_db()
            if requested_status and instance.payment_status != requested_status:
                raise serializers.ValidationError(
                    {
                        "payment_status": (
                            "Payment status follows the amount paid. "
                            f"This bill stayed {instance.get_payment_status_display()}."
                        )
                    }
                )
            confirm_pencil_appointment_if_paid(instance)
        return instance
