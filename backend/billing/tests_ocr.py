from decimal import Decimal
from io import BytesIO
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure
from billing.models import BillingRecord, ClinicPaymentConfig, PaymentSubmission
from billing.ocr_services import parse_gcash_receipt
from users.models import Role, User, UserRole


def _make_image(name="proof.jpg"):
    buf = BytesIO()
    Image.new("RGB", (200, 200), color="white").save(buf, format="JPEG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/jpeg")


class ParseGcashReceiptTests(APITestCase):
    def test_extracts_reference_and_amount_from_labeled_text(self):
        text = """
        GCash
        You sent
        Amount: PHP 1,250.00
        Ref No. 9876543210123
        To Barnabas Dental Clinic
        """
        parsed = parse_gcash_receipt(text)
        self.assertEqual(parsed["reference_number"], "9876543210123")
        self.assertEqual(parsed["amount"], "1250.00")
        self.assertEqual(parsed["confidence"], "high")

    def test_extracts_spaced_gcash_reference(self):
        text = """
        Sent via GCash
        Amount 500.00
        Total Amount Sent ₱ 500.00
        Ref No. 0038 084 460119
        Feb 22, 2026 10:04 PM
        """
        parsed = parse_gcash_receipt(text)
        self.assertEqual(parsed["reference_number"], "0038084460119")
        self.assertEqual(parsed["amount"], "500.00")

    def test_finds_long_numeric_reference_without_label(self):
        text = "Payment successful\n202401011234567\nThank you"
        parsed = parse_gcash_receipt(text)
        self.assertEqual(parsed["reference_number"], "202401011234567")
        self.assertIn(parsed["confidence"], {"medium", "high"})

    def test_ignores_phone_numbers_as_reference(self):
        text = "Send money to 09171234567\nAmount PHP 100.00"
        parsed = parse_gcash_receipt(text)
        self.assertNotEqual(parsed["reference_number"], "09171234567")
        self.assertEqual(parsed["amount"], "100.00")


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PaymentProofOcrApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="ocrpatient@test.com",
            password="TestPass123!",
            first_name="Ocr",
            last_name="Patient",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))

    def setUp(self):
        self.client.force_authenticate(user=self.patient)

    @patch("billing.ocr_services.extract_text_from_image")
    def test_ocr_endpoint_returns_parsed_fields(self, mock_extract):
        mock_extract.return_value = (
            "GCash Receipt\nAmount: ₱800.00\nRef No. GCASH99887766"
        )
        response = self.client.post(
            "/api/billing/payment-submissions/ocr/",
            {"proof_image": _make_image()},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["success"])
        self.assertEqual(response.data["reference_number"], "GCASH99887766")
        self.assertEqual(response.data["amount"], "800.00")
        self.assertEqual(response.data["confidence"], "high")

    @patch("billing.ocr_services.extract_text_from_image")
    def test_ocr_endpoint_soft_fails_when_nothing_found(self, mock_extract):
        mock_extract.return_value = "blurry unreadable screenshot"
        response = self.client.post(
            "/api/billing/payment-submissions/ocr/",
            {"proof_image": _make_image()},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data["success"])
        self.assertIsNone(response.data["reference_number"])

    def test_ocr_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            "/api/billing/payment-submissions/ocr/",
            {"proof_image": _make_image()},
            format="multipart",
        )
        self.assertIn(
            response.status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PaymentSubmitOcrTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="ocrsubmit@test.com",
            password="TestPass123!",
            first_name="Ocr",
            last_name="Submit",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        cls.procedure, _ = Procedure.objects.get_or_create(
            slug="ocr-submit-cleaning",
            defaults={
                "name": "Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("800.00"),
            },
        )

    def setUp(self):
        ClinicPaymentConfig.objects.all().delete()
        PaymentSubmission.objects.all().delete()
        config = ClinicPaymentConfig.get_solo()
        config.gcash_number = "09171234567"
        config.gcash_account_name = "Barnabas Dental Clinic"
        config.save()
        self.client.force_authenticate(user=self.patient)

    def _create_billing(self):
        from datetime import timedelta

        appt = Appointment.objects.create(
            patient=self.patient,
            appointment_date=timezone.localdate() + timedelta(days=2),
            start_time="10:00",
            end_time="10:30",
            status=Appointment.Status.PENCIL_BOOKED,
            booking_type=Appointment.BookingType.PENCIL,
            total_duration_minutes=30,
            total_amount=Decimal("800.00"),
        )
        appt.procedures.add(self.procedure)
        return BillingRecord.objects.create(
            patient=self.patient,
            appointment=appt,
            total_amount=Decimal("800.00"),
            amount_paid=Decimal("0"),
        )

    @patch("billing.serializers_payment.ocr_payment_proof")
    def test_submit_without_reference_reads_receipt(self, mock_ocr):
        mock_ocr.return_value = {
            "success": True,
            "reference_number": "0038084460119",
            "amount": "800.00",
            "confidence": "high",
            "raw_text": "Ref No. 0038084460119",
        }
        billing = self._create_billing()
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "proof_image": _make_image(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        submission = PaymentSubmission.objects.get()
        self.assertEqual(submission.reference_number, "0038084460119")

    @patch("billing.serializers_payment.ocr_payment_proof")
    def test_submit_without_readable_reference_is_rejected(self, mock_ocr):
        mock_ocr.return_value = {
            "success": False,
            "reference_number": None,
            "amount": None,
            "confidence": "none",
            "raw_text": "",
        }
        billing = self._create_billing()
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "proof_image": _make_image(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("proof_image", response.data)
        self.assertEqual(PaymentSubmission.objects.count(), 0)

    @patch("billing.serializers_payment.ocr_payment_proof")
    def test_submit_when_ocr_unavailable_prompts_manual_reference(self, mock_ocr):
        from billing.ocr_services import OcrUnavailableError

        mock_ocr.side_effect = OcrUnavailableError("Tesseract not installed")
        billing = self._create_billing()
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "proof_image": _make_image(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reference_number", response.data)
        self.assertIn("unavailable", response.data["reference_number"][0].lower())
        self.assertEqual(PaymentSubmission.objects.count(), 0)
