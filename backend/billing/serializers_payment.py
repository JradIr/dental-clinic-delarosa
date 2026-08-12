from decimal import Decimal

from rest_framework import serializers

from appointments.serializers_staff import PatientSummarySerializer
from config.media_urls import absolute_media_url

from .models import ClinicPaymentConfig, PaymentSubmission
from .ocr_services import OcrUnavailableError, ocr_payment_proof
from .payment_proof import validate_payment_proof_file
from .payment_services import build_payment_reference, gcash_reference_already_used, normalize_gcash_reference


class ClinicPaymentConfigSerializer(serializers.ModelSerializer):
    gcash_qr_url = serializers.SerializerMethodField()

    class Meta:
        model = ClinicPaymentConfig
        fields = [
            "gcash_number",
            "gcash_account_name",
            "gcash_qr_url",
            "updated_at",
        ]
        read_only_fields = ["gcash_qr_url", "updated_at"]

    def get_gcash_qr_url(self, obj):
        request = self.context.get("request")
        return absolute_media_url(request, obj.gcash_qr)


class PaymentInfoSerializer(serializers.Serializer):
    gcash_number = serializers.CharField()
    gcash_account_name = serializers.CharField()
    gcash_qr_url = serializers.CharField(allow_null=True)
    is_configured = serializers.BooleanField()
    instructions = serializers.CharField()


class PaymentSubmissionSerializer(serializers.ModelSerializer):
    patient = PatientSummarySerializer(read_only=True)
    proof_image_url = serializers.SerializerMethodField()
    billing_balance = serializers.SerializerMethodField()
    billing_total = serializers.SerializerMethodField()
    payment_reference = serializers.SerializerMethodField()
    appointment_id = serializers.SerializerMethodField()

    class Meta:
        model = PaymentSubmission
        fields = [
            "id",
            "patient",
            "billing_record",
            "amount",
            "reference_number",
            "proof_image_url",
            "status",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "billing_balance",
            "billing_total",
            "payment_reference",
            "appointment_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_proof_image_url(self, obj):
        request = self.context.get("request")
        return absolute_media_url(request, obj.proof_image)

    def get_billing_balance(self, obj):
        return str(obj.billing_record.balance)

    def get_billing_total(self, obj):
        return str(obj.billing_record.total_amount)

    def get_payment_reference(self, obj):
        return build_payment_reference(obj.billing_record_id)

    def get_appointment_id(self, obj):
        appt = obj.billing_record.appointment_id
        return appt


class PaymentProofOcrSerializer(serializers.Serializer):
    """Accept a receipt screenshot for OCR assist (does not create a submission)."""

    proof_image = serializers.ImageField()

    def validate_proof_image(self, value):
        validate_payment_proof_file(value)
        return value


class PatientPaymentSubmissionCreateSerializer(serializers.Serializer):
    billing_record_id = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=10, decimal_places=2)
    reference_number = serializers.CharField(max_length=64, required=False, allow_blank=True)
    proof_image = serializers.ImageField()

    def validate_proof_image(self, value):
        validate_payment_proof_file(value)
        return value

    def _reference_from_receipt(self, uploaded_file) -> str:
        try:
            result = ocr_payment_proof(uploaded_file)
        except OcrUnavailableError as exc:
            raise serializers.ValidationError(
                {
                    "reference_number": (
                        "Receipt scanning is unavailable. Please enter the GCash "
                        "reference number manually."
                    )
                }
            ) from exc
        finally:
            if hasattr(uploaded_file, "seek"):
                uploaded_file.seek(0)
        return normalize_gcash_reference(result.get("reference_number") or "")

    def validate(self, attrs):
        from .models import BillingRecord

        user = self.context["request"].user
        billing_id = attrs["billing_record_id"]
        try:
            billing = BillingRecord.objects.select_related("appointment").get(
                pk=billing_id,
                patient=user,
            )
        except BillingRecord.DoesNotExist as exc:
            raise serializers.ValidationError(
                {"billing_record_id": "Billing record not found."}
            ) from exc

        if billing.balance <= 0:
            raise serializers.ValidationError(
                {"billing_record_id": "This bill has no remaining balance."}
            )

        amount = Decimal(attrs["amount"])
        if amount <= 0:
            raise serializers.ValidationError(
                {"amount": "Amount must be greater than zero."}
            )
        if amount > billing.balance:
            raise serializers.ValidationError(
                {"amount": f"Amount cannot exceed balance of ₱{billing.balance}."}
            )

        pending = PaymentSubmission.objects.filter(
            billing_record=billing,
            status=PaymentSubmission.Status.PENDING,
        ).exists()
        if pending:
            raise serializers.ValidationError(
                {
                    "billing_record_id": (
                        "A payment proof is already pending review for this bill."
                    )
                }
            )

        ref = normalize_gcash_reference(attrs.get("reference_number") or "")
        if not ref:
            ref = self._reference_from_receipt(attrs["proof_image"])
        if not ref:
            raise serializers.ValidationError(
                {
                    "proof_image": (
                        "Could not read the reference number from this receipt. "
                        "Please upload a clearer GCash receipt."
                    )
                }
            )
        if gcash_reference_already_used(ref):
            raise serializers.ValidationError(
                {
                    "reference_number": (
                        "This GCash reference number is already used on another "
                        "pending or approved payment."
                    )
                }
            )
        attrs["reference_number"] = ref
        attrs["billing_record"] = billing
        return attrs

    def create(self, validated_data):
        billing = validated_data.pop("billing_record")
        validated_data.pop("billing_record_id", None)
        return PaymentSubmission.objects.create(
            patient=self.context["request"].user,
            billing_record=billing,
            **validated_data,
        )
