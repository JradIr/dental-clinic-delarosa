from datetime import date, time, timedelta
from decimal import Decimal
from io import BytesIO
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, ClinicSetting, Procedure
from billing.models import BillingRecord
from notifications.models import Notification
from users.models import PatientProfile, Role, User, UserRole


def _complete_booking_profile(user, phone):
    User.objects.filter(pk=user.pk).update(phone=phone)
    user.phone = phone
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    profile.date_of_birth = date(1995, 5, 15)
    profile.save(update_fields=["date_of_birth"])
    user.__dict__.pop("patient_profile", None)
    return user


def _make_image(name="proof.jpg"):
    buf = BytesIO()
    Image.new("RGB", (80, 80), color="blue").save(buf, format="JPEG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/jpeg")


def _list_rows(response):
    data = response.data
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return data.get("results", data)
    return data


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class AccessAndBadInputTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        user_role = Role.objects.get(slug=Role.USER)
        cls.owner = User.objects.create_user(
            email="access-owner@test.com",
            password="TestPass123!",
            first_name="Own",
            last_name="Er",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.owner, role=user_role)
        _complete_booking_profile(cls.owner, "09171110001")

        cls.intruder = User.objects.create_user(
            email="access-intruder@test.com",
            password="TestPass123!",
            first_name="In",
            last_name="Truder",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.intruder, role=user_role)
        _complete_booking_profile(cls.intruder, "09171110002")

        cls.receptionist = User.objects.create_user(
            email="access-recep@test.com",
            password="TestPass123!",
            first_name="Re",
            last_name="Cep",
        )
        UserRole.objects.create(
            user=cls.receptionist, role=Role.objects.get(slug=Role.RECEPTIONIST)
        )

        cls.admin = User.objects.create_user(
            email="access-admin@test.com",
            password="TestPass123!",
            first_name="Ad",
            last_name="Min",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))

        cls.procedure, _ = Procedure.objects.get_or_create(
            slug="access-test-cleaning",
            defaults={
                "name": "Access Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("500.00"),
            },
        )

        cls.visit_day = timezone.localdate() + timedelta(days=3)
        while cls.visit_day.weekday() == 6:
            cls.visit_day += timedelta(days=1)

        cls.appointment = Appointment.objects.create(
            patient=cls.owner,
            appointment_date=cls.visit_day,
            start_time=time(9, 0),
            end_time=time(9, 30),
            status=Appointment.Status.PENCIL_BOOKED,
            booking_type=Appointment.BookingType.PENCIL,
            total_duration_minutes=30,
            total_amount=Decimal("500.00"),
        )
        cls.appointment.procedures.add(cls.procedure)
        cls.billing = BillingRecord.objects.create(
            patient=cls.owner,
            appointment=cls.appointment,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
        )
        cls.notification = Notification.objects.create(
            user=cls.owner,
            notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
            title="Visit held",
            message="Your visit is on hold.",
            appointment=cls.appointment,
        )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def _login(self, email, password="TestPass123!"):
        self.client.force_authenticate(user=None)
        self.client.credentials()
        return self.client.post(
            "/api/users/token/",
            {"email": email, "password": password},
            format="json",
        )

    def test_patient_cannot_open_change_or_cancel_another_patients_records(self):
        self._auth(self.intruder)

        opened = self.client.get(f"/api/appointments/{self.appointment.id}/")
        self.assertEqual(opened.status_code, status.HTTP_404_NOT_FOUND)
        self.assertNotIn(self.owner.email, str(opened.data).lower())

        changed = self.client.post(
            f"/api/appointments/{self.appointment.id}/reschedule/",
            {
                "appointment_date": (self.visit_day + timedelta(days=1)).isoformat(),
                "start_time": "11:00",
            },
            format="json",
        )
        self.assertEqual(changed.status_code, status.HTTP_404_NOT_FOUND)

        cancelled = self.client.post(
            f"/api/appointments/{self.appointment.id}/cancel/",
            {"cancellation_reason": "schedule_conflict"},
            format="json",
        )
        self.assertEqual(cancelled.status_code, status.HTTP_404_NOT_FOUND)

        self.appointment.refresh_from_db()
        self.assertEqual(self.appointment.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(self.appointment.start_time, time(9, 0))

        bills = self.client.get("/api/billing/")
        self.assertEqual(bills.status_code, status.HTTP_200_OK)
        bill_ids = {row["id"] for row in _list_rows(bills)}
        self.assertNotIn(self.billing.id, bill_ids)

        pay = self.client.post(f"/api/billing/{self.billing.id}/pay-at-clinic/")
        self.assertEqual(pay.status_code, status.HTTP_404_NOT_FOUND)
        self.billing.refresh_from_db()
        self.assertEqual(self.billing.amount_paid, Decimal("0"))

        proof = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": self.billing.id,
                "amount": "100.00",
                "reference_number": "ACCESSOTHER1",
                "proof_image": _make_image("other-bill.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(proof.status_code, status.HTTP_400_BAD_REQUEST)

        notes = self.client.get("/api/notifications/")
        self.assertEqual(notes.status_code, status.HTTP_200_OK)
        note_ids = {row["id"] for row in _list_rows(notes)}
        self.assertNotIn(self.notification.id, note_ids)

        marked = self.client.post(f"/api/notifications/{self.notification.id}/read/")
        self.assertEqual(marked.status_code, status.HTTP_404_NOT_FOUND)
        self.notification.refresh_from_db()
        self.assertFalse(self.notification.is_read)

    def test_patient_token_rejected_on_staff_appointment_billing_settings_and_audit(self):
        self._auth(self.intruder)
        routes = [
            ("get", "/api/appointments/staff/"),
            ("post", "/api/appointments/staff/"),
            ("get", "/api/billing/staff/"),
            ("get", "/api/settings/clinic/"),
            ("patch", "/api/settings/clinic/"),
            ("get", "/api/audit-logs/"),
        ]
        for method, url in routes:
            with self.subTest(method=method, url=url):
                request = getattr(self.client, method)
                kwargs = {"format": "json"}
                if method == "post":
                    kwargs["data"] = {
                        "patient_id": self.owner.id,
                        "appointment_date": self.visit_day.isoformat(),
                        "start_time": "10:00",
                        "procedure_ids": [self.procedure.id],
                    }
                elif method == "patch":
                    kwargs["data"] = [{"key": "sms_enabled", "value": "true"}]
                response = request(url, **kwargs)
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_receptionist_cannot_change_settings_or_read_audit_log(self):
        ClinicSetting.objects.update_or_create(
            key="sms_enabled",
            defaults={"value": "false", "description": "SMS"},
        )
        self._auth(self.receptionist)

        changed = self.client.patch(
            "/api/settings/clinic/",
            [{"key": "sms_enabled", "value": "true"}],
            format="json",
        )
        self.assertEqual(changed.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(ClinicSetting.objects.get(key="sms_enabled").value, "false")

        detail = self.client.patch(
            "/api/settings/clinic/sms_enabled/",
            {"value": "true"},
            format="json",
        )
        self.assertEqual(detail.status_code, status.HTTP_403_FORBIDDEN)

        logs = self.client.get("/api/audit-logs/")
        self.assertEqual(logs.status_code, status.HTTP_403_FORBIDDEN)

    def test_deactivated_and_deleted_accounts_cannot_login_or_book(self):
        deactivated = User.objects.create_user(
            email="access-deactivated@test.com",
            password="TestPass123!",
            first_name="De",
            last_name="Activated",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=deactivated, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(deactivated, "09171110003")

        login = self._login(deactivated.email)
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        access = login.data["access"]

        deactivated.is_active = False
        deactivated.save(update_fields=["is_active", "updated_at"])

        blocked_login = self._login(deactivated.email)
        self.assertEqual(blocked_login.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn("access", blocked_login.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        booked = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.visit_day.isoformat(),
                "start_time": "14:00",
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(booked.status_code, status.HTTP_401_UNAUTHORIZED)

        deleted = User.objects.create_user(
            email="access-deleted@test.com",
            password="TestPass123!",
            first_name="Del",
            last_name="Eted",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=deleted, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(deleted, "09171110004")
        deleted_login = self._login(deleted.email)
        self.assertEqual(deleted_login.status_code, status.HTTP_200_OK)
        deleted_access = deleted_login.data["access"]
        deleted.soft_delete()

        gone_login = self._login(deleted.email)
        self.assertEqual(gone_login.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn("access", gone_login.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {deleted_access}")
        gone_book = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.visit_day.isoformat(),
                "start_time": "15:00",
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(gone_book.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_booking_rejects_missing_date_and_sunday(self):
        self._auth(self.intruder)
        missing_date = self.client.post(
            "/api/appointments/",
            {
                "start_time": "09:00",
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(missing_date.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("appointment_date", missing_date.data)

        sunday = timezone.localdate() + timedelta(days=1)
        while sunday.weekday() != 6:
            sunday += timedelta(days=1)
        sunday_book = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": sunday.isoformat(),
                "start_time": "09:00",
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(sunday_book.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("appointment_date", sunday_book.data)
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.intruder, appointment_date=sunday
            ).exists()
        )

    def test_search_with_quotes_percent_or_sql_text_does_not_error(self):
        queries = ['"', "'", "%", "1; DROP TABLE users;--", "1' OR '1'='1"]
        self._auth(self.receptionist)
        for query in queries:
            with self.subTest(query=query, route="patients"):
                response = self.client.get("/api/patients/", {"search": query})
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIsInstance(_list_rows(response), list)

            with self.subTest(query=query, route="appointments"):
                response = self.client.get("/api/appointments/staff/", {"search": query})
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIsInstance(_list_rows(response), list)

            with self.subTest(query=query, route="billing"):
                response = self.client.get("/api/billing/staff/", {"search": query})
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIsInstance(_list_rows(response), list)

        self._auth(self.admin)
        for query in queries:
            with self.subTest(query=query, route="audit"):
                response = self.client.get("/api/audit-logs/", {"search": query})
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIsInstance(_list_rows(response), list)

    @patch("billing.serializers_payment.ocr_payment_proof")
    def test_negative_and_missing_payment_amounts_are_rejected(self, mock_ocr):
        mock_ocr.return_value = {
            "success": True,
            "reference_number": "ACCESSREF1",
            "amount": "100.00",
            "confidence": "high",
        }
        self._auth(self.owner)
        negative = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": self.billing.id,
                "amount": "-50.00",
                "reference_number": "ACCESSNEG1",
                "proof_image": _make_image("neg.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(negative.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("amount", negative.data)

        missing = self.client.post(
            "/api/billing/payment-submissions/",
            {
                "billing_record_id": self.billing.id,
                "reference_number": "ACCESSMISS1",
                "proof_image": _make_image("miss.jpg"),
            },
            format="multipart",
        )
        self.assertEqual(missing.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("amount", missing.data)
        self.assertFalse(
            self.billing.payment_submissions.filter(
                reference_number__in=["ACCESSNEG1", "ACCESSMISS1"]
            ).exists()
        )
