from datetime import timedelta
from decimal import Decimal
from io import BytesIO
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APIRequestFactory, APITestCase

from appointments.models import Appointment, Procedure
from billing.models import BillingRecord, ClinicPaymentConfig, PaymentSubmission
from billing.payment_services import get_payment_info_payload, payment_amount_mismatch
from notifications.models import Notification
from users.models import ClinicPermission, Role, User, UserRole
from audit.models import AuditLog


def _make_image(name="proof.jpg"):
    buf = BytesIO()
    Image.new("RGB", (120, 120), color="blue").save(buf, format="JPEG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/jpeg")


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PaymentFlowTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="paypatient@test.com",
            password="TestPass123!",
            first_name="Pay",
            last_name="Patient",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))

        cls.receptionist = User.objects.create_user(
            email="payrecep@test.com",
            password="TestPass123!",
            first_name="Pay",
            last_name="Recep",
        )
        UserRole.objects.create(
            user=cls.receptionist, role=Role.objects.get(slug=Role.RECEPTIONIST)
        )

        cls.admin = User.objects.create_user(
            email="payadmin@test.com",
            password="TestPass123!",
            first_name="Pay",
            last_name="Admin",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))

        cls.dentist = User.objects.create_user(
            email="paydentist@test.com",
            password="TestPass123!",
            first_name="Pay",
            last_name="Dentist",
        )
        UserRole.objects.create(user=cls.dentist, role=Role.objects.get(slug=Role.DENTIST))

        cls.procedure, _ = Procedure.objects.get_or_create(
            slug="payment-test-cleaning",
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

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def _pencil_appointment_with_billing(self):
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
        billing = BillingRecord.objects.create(
            patient=self.patient,
            appointment=appt,
            total_amount=Decimal("800.00"),
            amount_paid=Decimal("0"),
        )
        return appt, billing

    def test_is_configured_requires_name_and_number(self):
        config = ClinicPaymentConfig.get_solo()
        config.gcash_number = "09171234567"
        config.gcash_account_name = ""
        config.save()

        payload = get_payment_info_payload(APIRequestFactory().get("/"))
        self.assertFalse(payload["is_configured"])

        config.gcash_account_name = "Clinic"
        config.gcash_number = ""
        config.save()
        payload = get_payment_info_payload(APIRequestFactory().get("/"))
        self.assertFalse(payload["is_configured"])

        config.gcash_number = "09171234567"
        config.save()
        payload = get_payment_info_payload(APIRequestFactory().get("/"))
        self.assertTrue(payload["is_configured"])

    def test_patient_can_submit_payment_proof(self):
        _, billing = self._pencil_appointment_with_billing()
        self._auth(self.patient)
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "reference_number": "GCASH123456",
                "proof_image": _make_image(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PaymentSubmission.objects.count(), 1)
        submission = PaymentSubmission.objects.get()
        self.assertEqual(submission.status, PaymentSubmission.Status.PENDING)

    def test_submit_stores_ocr_metadata(self):
        _, billing = self._pencil_appointment_with_billing()
        self._auth(self.patient)
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "reference_number": "GCASH123456",
                "ocr_amount": "750.00",
                "ocr_confidence": "high",
                "proof_image": _make_image("ocrmeta.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        submission = PaymentSubmission.objects.get()
        self.assertEqual(submission.ocr_amount, Decimal("750.00"))
        self.assertEqual(submission.ocr_confidence, "high")
        self.assertTrue(response.data["amount_mismatch"])

    def test_payment_amount_mismatch_helper(self):
        self.assertFalse(payment_amount_mismatch(Decimal("800"), None))
        self.assertFalse(payment_amount_mismatch(Decimal("800"), Decimal("800")))
        self.assertTrue(payment_amount_mismatch(Decimal("800"), Decimal("750")))

    def test_duplicate_gcash_reference_blocked_on_submit(self):
        _, billing = self._pencil_appointment_with_billing()
        self._auth(self.patient)
        first = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "400.00",
                "reference_number": "GCASH-DUP-1",
                "proof_image": _make_image("dup1.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        other_patient = User.objects.create_user(
            email="paypatient2@test.com",
            password="TestPass123!",
            first_name="Pay2",
            last_name="Patient",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=other_patient, role=Role.objects.get(slug=Role.USER))
        appt2 = Appointment.objects.create(
            patient=other_patient,
            appointment_date=timezone.localdate() + timedelta(days=3),
            start_time="11:00",
            end_time="11:30",
            status=Appointment.Status.PENCIL_BOOKED,
            booking_type=Appointment.BookingType.PENCIL,
            total_duration_minutes=30,
            total_amount=Decimal("800.00"),
        )
        appt2.procedures.add(self.procedure)
        billing2 = BillingRecord.objects.create(
            patient=other_patient,
            appointment=appt2,
            total_amount=Decimal("800.00"),
            amount_paid=Decimal("0"),
        )

        self._auth(other_patient)
        second = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing2.id,
                "amount": "400.00",
                "reference_number": "gcash-dup-1",
                "proof_image": _make_image("dup2.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reference_number", second.data)

    def test_duplicate_gcash_reference_blocked_with_different_formatting(self):
        _, billing = self._pencil_appointment_with_billing()
        self._auth(self.patient)
        first = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "400.00",
                "reference_number": "GCASH-123-456",
                "proof_image": _make_image("fmt1.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            PaymentSubmission.objects.get().reference_number,
            "GCASH123456",
        )

        other_patient = User.objects.create_user(
            email="paypatient3@test.com",
            password="TestPass123!",
            first_name="Pay3",
            last_name="Patient",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=other_patient, role=Role.objects.get(slug=Role.USER))
        appt2 = Appointment.objects.create(
            patient=other_patient,
            appointment_date=timezone.localdate() + timedelta(days=4),
            start_time="12:00",
            end_time="12:30",
            status=Appointment.Status.PENCIL_BOOKED,
            booking_type=Appointment.BookingType.PENCIL,
            total_duration_minutes=30,
            total_amount=Decimal("800.00"),
        )
        appt2.procedures.add(self.procedure)
        billing2 = BillingRecord.objects.create(
            patient=other_patient,
            appointment=appt2,
            total_amount=Decimal("800.00"),
            amount_paid=Decimal("0"),
        )

        self._auth(other_patient)
        second = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing2.id,
                "amount": "400.00",
                "reference_number": "gcash123456",
                "proof_image": _make_image("fmt2.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reference_number", second.data)

    def test_rejected_reference_can_be_resubmitted(self):
        _, billing = self._pencil_appointment_with_billing()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("800.00"),
            reference_number="GCASH-RETRY",
            proof_image=_make_image("retry.jpg"),
            status=PaymentSubmission.Status.REJECTED,
            rejection_reason="Blurry receipt",
        )
        self._auth(self.patient)
        response = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": billing.id,
                "amount": "800.00",
                "reference_number": "GCASH-RETRY",
                "proof_image": _make_image("retry2.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            PaymentSubmission.objects.filter(
                reference_number="GCASHRETRY",
                status=PaymentSubmission.Status.PENDING,
            ).count(),
            1,
        )
        submission.refresh_from_db()
        self.assertEqual(submission.status, PaymentSubmission.Status.REJECTED)

    def test_staff_approve_updates_billing_and_confirms_pencil(self):
        appt, billing = self._pencil_appointment_with_billing()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("800.00"),
            reference_number="GCASH999",
            proof_image=_make_image("approved.jpg"),
        )
        self._auth(self.receptionist)
        response = self.client.post(
            f"/api/billing/staff/payment-submissions/{submission.id}/approve/"
        )
        if response.status_code != status.HTTP_200_OK:
            self.fail(f"approve failed: {response.status_code} {getattr(response, 'data', response.content)}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        billing.refresh_from_db()
        appt.refresh_from_db()
        submission.refresh_from_db()
        self.assertEqual(billing.payment_status, BillingRecord.PaymentStatus.PAID)
        self.assertEqual(appt.status, Appointment.Status.CONFIRMED)
        self.assertEqual(submission.status, PaymentSubmission.Status.APPROVED)
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                notification_type="payment_approved",
                appointment=appt,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                notification_type="appointment_confirmed",
                appointment=appt,
            ).count(),
            1,
        )
        self.assertTrue(
            AuditLog.objects.filter(
                action=AuditLog.Action.APPROVE,
                resource_type="payment_submission",
                resource_id=str(submission.pk),
                actor=self.receptionist,
            ).exists()
        )

        detail = self.client.get(f"/api/billing/staff/{billing.id}/")
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertEqual(detail.data["gcash_reference"], "GCASH999")

    def test_cash_billing_has_empty_gcash_reference(self):
        _, billing = self._pencil_appointment_with_billing()
        self._auth(self.receptionist)
        response = self.client.patch(
            f"/api/billing/staff/{billing.id}/",
            {
                "amount_paid": "800.00",
                "payment_method": "cash",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["gcash_reference"], "")

    def test_staff_reject_payment_proof(self):
        appt, billing = self._pencil_appointment_with_billing()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("800.00"),
            reference_number="GCASH777",
            proof_image=_make_image("reject.jpg"),
        )
        self._auth(self.receptionist)
        response = self.client.post(
            f"/api/billing/staff/payment-submissions/{submission.id}/reject/",
            {"rejection_reason": "Amount mismatch"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        submission.refresh_from_db()
        self.assertEqual(submission.status, PaymentSubmission.Status.REJECTED)
        self.assertEqual(submission.rejection_reason, "Amount mismatch")
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.CANCELLED)
        self.assertEqual(appt.cancellation_details, "Amount mismatch")
        self.assertTrue(
            Notification.objects.filter(
                user=self.patient,
                notification_type="payment_rejected",
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=self.patient,
                notification_type="appointment_cancelled",
            ).exists()
        )
        self.assertFalse(
            Notification.objects.filter(
                user=self.receptionist,
                notification_type="payment_rejected",
            ).exists()
        )
        self.assertFalse(
            Notification.objects.filter(
                user=self.receptionist,
                notification_type="appointment_cancelled",
            ).exists()
        )
        self.assertTrue(
            AuditLog.objects.filter(
                action=AuditLog.Action.REJECT,
                resource_type="payment_submission",
                resource_id=str(submission.pk),
                actor=self.receptionist,
            ).exists()
        )
        self.assertTrue(response.data.get("appointment_cancelled"))

    def test_reject_requires_comment(self):
        _, billing = self._pencil_appointment_with_billing()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("800.00"),
            reference_number="GCASH888",
            proof_image=_make_image("nocomment.jpg"),
        )
        self._auth(self.receptionist)
        response = self.client.post(
            f"/api/billing/staff/payment-submissions/{submission.id}/reject/",
            {},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("comment", response.data["detail"].lower())
        submission.refresh_from_db()
        self.assertEqual(submission.status, PaymentSubmission.Status.PENDING)

    def test_reject_partial_payment_keeps_appointment(self):
        appt, billing = self._pencil_appointment_with_billing()
        billing.amount_paid = Decimal("400.00")
        billing.total_amount = Decimal("800.00")
        billing.save()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("400.00"),
            reference_number="GCASHPARTIAL",
            proof_image=_make_image("partial.jpg"),
        )
        self._auth(self.receptionist)
        response = self.client.post(
            f"/api/billing/staff/payment-submissions/{submission.id}/reject/",
            {"rejection_reason": "Wrong receipt image"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data.get("appointment_cancelled"))
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.PENCIL_BOOKED)
        rejected = Notification.objects.get(
            user=self.patient,
            notification_type="payment_rejected",
        )
        self.assertNotIn("was cancelled", rejected.message.lower())
        self.assertIn("still scheduled", rejected.message.lower())
        self.assertFalse(
            Notification.objects.filter(
                user=self.patient,
                notification_type="appointment_cancelled",
            ).exists()
        )

    def test_payment_config_get_requires_settings_view(self):
        self._auth(self.receptionist)
        response = self.client.get("/api/billing/staff/payment-config/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self._auth(self.admin)
        response = self.client.get("/api/billing/staff/payment-config/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["gcash_number"], "09171234567")

    def test_payment_config_patch_requires_settings_manage(self):
        self._auth(self.receptionist)
        response = self.client.patch(
            "/api/billing/staff/payment-config/",
            {"gcash_number": "09998887777"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self._auth(self.admin)
        response = self.client.patch(
            "/api/billing/staff/payment-config/",
            {"gcash_number": "09998887777"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        config = ClinicPaymentConfig.get_solo()
        self.assertEqual(config.gcash_number, "09998887777")

    def test_payment_qr_upload_requires_settings_manage(self):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/billing/staff/payment-config/qr/",
            {"gcash_qr": _make_image("qr.jpg")},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self._auth(self.admin)
        response = self.client.post(
            "/api/billing/staff/payment-config/qr/",
            {"gcash_qr": _make_image("qr-admin.jpg")},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data.get("gcash_qr_url"))

    def test_payment_qr_upload_returns_clear_error_on_storage_failure(self):
        self._auth(self.admin)
        with patch.object(ClinicPaymentConfig, "save") as mock_save:
            mock_save.side_effect = Exception("Must supply cloud_name")
            response = self.client.post(
                "/api/billing/staff/payment-config/qr/",
                {"gcash_qr": _make_image("qr-fail.jpg")},
                format="multipart",
            )
        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertIn("gcash_qr", response.data)
        self.assertIn("cloud_name", response.data["gcash_qr"][0].lower())

    def test_verify_submissions_require_billing_verify(self):
        _, billing = self._pencil_appointment_with_billing()
        submission = PaymentSubmission.objects.create(
            patient=self.patient,
            billing_record=billing,
            amount=Decimal("800.00"),
            reference_number="GCASH555",
            proof_image=_make_image("verify.jpg"),
        )
        self._auth(self.dentist)
        response = self.client.get("/api/billing/staff/payment-submissions/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        self._auth(self.receptionist)
        response = self.client.get("/api/billing/staff/payment-submissions/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self._auth(self.dentist)
        response = self.client.post(
            f"/api/billing/staff/payment-submissions/{submission.id}/approve/"
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_patient_cannot_access_staff_payment_config(self):
        self._auth(self.patient)
        response = self.client.get("/api/billing/staff/payment-config/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("Staff access", response.data["detail"])

    def test_patient_can_commit_cash_clinic_payment(self):
        appt, billing = self._pencil_appointment_with_billing()
        expires = timezone.now() + timedelta(hours=4)
        appt.pencil_expires_at = expires
        appt.save(update_fields=["pencil_expires_at"])
        self._auth(self.patient)
        response = self.client.post(f"/api/billing/{billing.id}/pay-at-clinic/")
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        billing.refresh_from_db()
        appt.refresh_from_db()
        self.assertEqual(billing.payment_method, BillingRecord.PaymentMethod.CASH)
        self.assertEqual(billing.amount_paid, Decimal("0"))
        self.assertEqual(billing.payment_status, BillingRecord.PaymentStatus.UNPAID)
        self.assertEqual(appt.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(appt.pencil_expires_at, expires)

    def test_staff_cash_payment_confirms_pencil_booking(self):
        appt, billing = self._pencil_appointment_with_billing()
        self._auth(self.receptionist)
        response = self.client.patch(
            f"/api/billing/staff/{billing.id}/",
            {
                "amount_paid": "800.00",
                "payment_method": "cash",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        billing.refresh_from_db()
        self.assertEqual(billing.payment_status, BillingRecord.PaymentStatus.PAID)
        self.assertEqual(appt.status, Appointment.Status.CONFIRMED)

    def test_admin_role_has_settings_permissions(self):
        admin_role = Role.objects.get(slug=Role.ADMIN)
        for codename in ("settings.view", "settings.manage", "billing.verify"):
            self.assertTrue(
                ClinicPermission.objects.filter(
                    codename=codename,
                    role_permissions__role=admin_role,
                ).exists(),
                msg=f"Admin missing {codename}",
            )
