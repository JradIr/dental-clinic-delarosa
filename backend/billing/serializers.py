from rest_framework import serializers

from .models import BillingRecord, PaymentSubmission
from .payment_services import build_payment_reference


class BillingRecordSerializer(serializers.ModelSerializer):
    balance = serializers.DecimalField(max_digits=10, decimal_places=2, read_only=True)
    appointment_date = serializers.DateField(
        source="appointment.appointment_date",
        read_only=True,
        allow_null=True,
    )
    payment_reference = serializers.SerializerMethodField()
    gcash_reference = serializers.SerializerMethodField()
    has_pending_payment = serializers.SerializerMethodField()

    class Meta:
        model = BillingRecord
        fields = [
            "id",
            "description",
            "total_amount",
            "amount_paid",
            "balance",
            "payment_method",
            "payment_status",
            "appointment",
            "appointment_date",
            "payment_reference",
            "gcash_reference",
            "has_pending_payment",
            "created_at",
        ]

    def get_payment_reference(self, obj):
        return build_payment_reference(obj.id)

    def get_gcash_reference(self, obj):
        submission = (
            obj.payment_submissions.filter(status=PaymentSubmission.Status.APPROVED)
            .order_by("-reviewed_at")
            .first()
        )
        if submission and submission.reference_number:
            return submission.reference_number
        return ""

    def get_has_pending_payment(self, obj):
        return obj.payment_submissions.filter(
            status=PaymentSubmission.Status.PENDING
        ).exists()
