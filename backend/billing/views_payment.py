from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.mixins import StaffPermissionMixin
from audit.services import client_ip
from users.permissions import IsPatientUser

from .media_storage import safe_delete_file_field, storage_field_error_response
from .models import BillingRecord, ClinicPaymentConfig, PaymentSubmission
from .payment_proof import validate_payment_proof_file
from .payment_services import (
    approve_payment_submission,
    commit_cash_clinic_payment,
    get_payment_info_payload,
    reject_payment_submission,
)
from .serializers import BillingRecordSerializer
from .ocr_services import OcrUnavailableError, ocr_payment_proof
from .serializers_payment import (
    ClinicPaymentConfigSerializer,
    PatientPaymentSubmissionCreateSerializer,
    PaymentInfoSerializer,
    PaymentProofOcrSerializer,
    PaymentSubmissionSerializer,
)


class PayAtClinicView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request, pk):
        billing = (
            BillingRecord.objects.select_related("appointment")
            .filter(pk=pk, patient=request.user)
            .first()
        )
        if billing is None:
            return Response(status=status.HTTP_404_NOT_FOUND)
        try:
            billing = commit_cash_clinic_payment(billing)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(BillingRecordSerializer(billing).data)


class PaymentInfoView(APIView):
    """GCash details for patients to pay the clinic."""

    permission_classes = [IsAuthenticated, IsPatientUser]

    def get(self, request):
        payload = get_payment_info_payload(request)
        serializer = PaymentInfoSerializer(payload)
        return Response(serializer.data)


class ClinicPaymentConfigView(StaffPermissionMixin, APIView):
    staff_permissions = {
        "GET": "settings.view",
        "PATCH": "settings.manage",
        "PUT": "settings.manage",
    }

    def get(self, request):
        config = ClinicPaymentConfig.get_solo()
        return Response(
            ClinicPaymentConfigSerializer(config, context={"request": request}).data
        )

    def patch(self, request):
        config = ClinicPaymentConfig.get_solo()
        serializer = ClinicPaymentConfigSerializer(
            config,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            ClinicPaymentConfigSerializer(config, context={"request": request}).data
        )


class ClinicPaymentQrUploadView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "settings.manage", "DELETE": "settings.manage"}

    @staticmethod
    def _config_payload(config, request):
        try:
            data = ClinicPaymentConfigSerializer(
                config, context={"request": request}
            ).data
        except Exception as exc:
            payload, code = storage_field_error_response("gcash_qr", exc)
            return None, Response(payload, status=code)
        return data, None

    def post(self, request):
        uploaded = request.FILES.get("gcash_qr")
        if not uploaded:
            return Response(
                {"gcash_qr": ["No file was submitted."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_payment_proof_file(uploaded)
        except DjangoValidationError as exc:
            return Response(
                {"gcash_qr": exc.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        config = ClinicPaymentConfig.get_solo()
        safe_delete_file_field(config.gcash_qr)
        config.gcash_qr = uploaded
        try:
            config.save(update_fields=["gcash_qr", "updated_at"])
        except Exception as exc:
            payload, code = storage_field_error_response("gcash_qr", exc)
            return Response(payload, status=code)

        data, error_response = self._config_payload(config, request)
        if error_response is not None:
            return error_response
        return Response(data)

    def delete(self, request):
        config = ClinicPaymentConfig.get_solo()
        if config.gcash_qr:
            safe_delete_file_field(config.gcash_qr)
            config.gcash_qr = None
            config.save(update_fields=["gcash_qr", "updated_at"])
        data, error_response = self._config_payload(config, request)
        if error_response is not None:
            return error_response
        return Response(data)


class PatientPaymentSubmissionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return PatientPaymentSubmissionCreateSerializer
        return PaymentSubmissionSerializer

    def get_queryset(self):
        return (
            PaymentSubmission.objects.filter(patient=self.request.user)
            .select_related("billing_record", "billing_record__appointment")
            .order_by("-created_at")
        )

    def create(self, request, *args, **kwargs):
        serializer = PatientPaymentSubmissionCreateSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        return Response(
            PaymentSubmissionSerializer(record, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class PaymentProofOcrView(APIView):
    """OCR assist: extract GCash reference / amount from a receipt screenshot."""

    permission_classes = [IsAuthenticated, IsPatientUser]

    def post(self, request):
        serializer = PaymentProofOcrSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        uploaded = serializer.validated_data["proof_image"]
        try:
            result = ocr_payment_proof(uploaded)
        except DjangoValidationError as exc:
            return Response(
                {"proof_image": exc.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except OcrUnavailableError as exc:
            return Response(
                {
                    "detail": str(exc),
                    "success": False,
                    "reference_number": None,
                    "amount": None,
                    "confidence": "none",
                    "raw_text": "",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "success": result["success"],
                "reference_number": result["reference_number"],
                "amount": result["amount"],
                "confidence": result["confidence"],
                # raw_text helps debugging during defense/demo; keep short in serializer path
                "raw_text": result.get("raw_text") or "",
            }
        )


class StaffPaymentSubmissionListView(StaffPermissionMixin, generics.ListAPIView):
    staff_permissions = {"GET": "billing.verify"}
    serializer_class = PaymentSubmissionSerializer
    pagination_class = None

    def get_queryset(self):
        qs = (
            PaymentSubmission.objects.select_related(
                "patient",
                "billing_record",
                "billing_record__appointment",
                "reviewed_by",
            )
            .order_by("-created_at")
        )
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs


class StaffPaymentSubmissionApproveView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "billing.verify"}

    def post(self, request, pk):
        try:
            submission = PaymentSubmission.objects.select_related(
                "billing_record",
                "billing_record__appointment",
                "patient",
            ).get(pk=pk)
        except PaymentSubmission.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        try:
            approve_payment_submission(
                submission, request.user, ip_address=client_ip(request)
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        submission.refresh_from_db()
        return Response(
            PaymentSubmissionSerializer(submission, context={"request": request}).data
        )


class StaffPaymentSubmissionRejectView(StaffPermissionMixin, APIView):
    staff_permissions = {"POST": "billing.verify"}

    def post(self, request, pk):
        try:
            submission = PaymentSubmission.objects.select_related(
                "patient",
                "billing_record",
                "billing_record__appointment",
            ).get(pk=pk)
        except PaymentSubmission.DoesNotExist:
            return Response(status=status.HTTP_404_NOT_FOUND)

        reason = request.data.get("rejection_reason", "")
        try:
            submission, cancelled_appointment = reject_payment_submission(
                submission,
                request.user,
                reason=reason,
                ip_address=client_ip(request),
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        submission.refresh_from_db()
        payload = PaymentSubmissionSerializer(
            submission, context={"request": request}
        ).data
        payload["appointment_cancelled"] = cancelled_appointment is not None
        return Response(payload)
