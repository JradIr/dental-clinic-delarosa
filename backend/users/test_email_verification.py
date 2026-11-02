from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.tokens import default_token_generator
from django.test import override_settings
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Procedure
from users.models import Role, User, UserRole


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class EmailVerificationAPITestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.procedure = Procedure.objects.filter(is_active=True).first()
        if cls.procedure is None:
            cls.procedure = Procedure.objects.create(
                name="Checkup",
                slug="checkup",
                duration_minutes=60,
                price="500.00",
            )

    def _register_patient(self, email="verify@test.com", code="123456"):
        with patch("users.signup_otp.generate_otp_code", return_value=code), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": email,
                    "first_name": "Verify",
                    "last_name": "Me",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        user = User.objects.get(email=email)
        self.assertIsNone(user.email_verified_at)
        self.assertTrue(user.signup_otp_hash)
        return user, response

    def _complete_booking_profile(self, user, phone="09171234567"):
        from datetime import date

        from users.models import PatientProfile

        User.objects.filter(pk=user.pk).update(phone=phone)
        user.phone = phone
        profile, _ = PatientProfile.objects.get_or_create(user=user)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])
        user.__dict__.pop("patient_profile", None)
        return user

    def test_register_sends_code_and_does_not_tell_them_to_sign_in(self):
        with patch("users.signup_otp.generate_otp_code", return_value="123456") as mock_code, patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ) as mock_send:
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": "newpatient@test.com",
                    "first_name": "New",
                    "last_name": "Patient",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        mock_code.assert_called()
        mock_send.assert_called_once()
        self.assertNotIn("123456", str(response.data))
        message = response.data.get("message", "").lower()
        self.assertIn("10 minutes", message)
        self.assertNotIn("sign in", message)
        self.assertNotIn("access", response.data)

    def test_public_register_cannot_login_before_code(self):
        user, _ = self._register_patient("blocked@test.com")
        response = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("code", str(response.data).lower())

    def test_correct_code_allows_login(self):
        user, _ = self._register_patient("ok@test.com", code="654321")
        confirm = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "654321"},
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertIsNotNone(user.email_verified_at)
        self.assertFalse(user.signup_otp_hash)
        login = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK)
        self.assertIn("access", login.data)

    def test_code_older_than_10_minutes_fails_even_if_digits_match(self):
        user, _ = self._register_patient("stale@test.com", code="111111")
        User.objects.filter(pk=user.pk).update(
            signup_otp_expires_at=timezone.now() - timedelta(minutes=11)
        )
        confirm = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "111111"},
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("expired", str(confirm.data).lower())
        login = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_400_BAD_REQUEST)

    def test_wrong_code_is_rejected(self):
        user, _ = self._register_patient("wrong@test.com", code="222222")
        confirm = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "000000"},
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("incorrect", str(confirm.data).lower())

    def test_failed_email_does_not_leave_account(self):
        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(False, "resend down")
        ):
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": "nosend@test.com",
                    "first_name": "No",
                    "last_name": "Send",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertFalse(User.objects.filter(email="nosend@test.com").exists())
        self.assertNotIn("sign in", str(response.data).lower())

    def test_resend_invalidates_previous_code(self):
        user, _ = self._register_patient("resend@test.com", code="111111")
        User.objects.filter(pk=user.pk).update(
            signup_otp_sent_at=timezone.now() - timedelta(seconds=61)
        )
        with patch("users.signup_otp.generate_otp_code", return_value="222222"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            resend = self.client.post(
                "/api/users/register/resend-code/",
                {"email": user.email},
                format="json",
            )
        self.assertEqual(resend.status_code, status.HTTP_200_OK)
        old = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "111111"},
            format="json",
        )
        self.assertEqual(old.status_code, status.HTTP_400_BAD_REQUEST)
        new = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "222222"},
            format="json",
        )
        self.assertEqual(new.status_code, status.HTTP_200_OK)

    def test_resend_too_soon_is_rejected(self):
        user, _ = self._register_patient("wait@test.com")
        response = self.client.post(
            "/api/users/register/resend-code/",
            {"email": user.email},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("wait", str(response.data).lower())

    def test_staff_created_patient_can_login_without_otp(self):
        user = User.objects.create_user(
            email="staffmade@test.com",
            password="TestPass123!",
            first_name="Staff",
            last_name="Made",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        self.assertFalse(user.signup_otp_hash)
        response = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)

    def test_legacy_unverified_patient_can_still_login(self):
        user = User.objects.create_user(
            email="legacy@test.com",
            password="TestPass123!",
            first_name="Old",
            last_name="Patient",
            email_verified_at=None,
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        response = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_verify_email_sets_timestamp(self):
        user, _ = self._register_patient("confirmed@test.com")
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)

        response = self.client.post(
            "/api/users/verify-email/",
            {"uid": uid, "token": token},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertIsNotNone(user.email_verified_at)

    def test_unverified_patient_can_book(self):
        user, _ = self._register_patient("unverified@test.com")
        self._complete_booking_profile(user)
        self.client.force_authenticate(user=user)
        tomorrow = timezone.localdate() + timedelta(days=2)
        while tomorrow.weekday() == 6:
            tomorrow += timedelta(days=1)

        slots = self.client.get(
            f"/api/appointments/slots/compatible/?procedure_ids={self.procedure.id}&date={tomorrow.isoformat()}"
        )
        self.assertEqual(slots.status_code, status.HTTP_200_OK)
        self.assertTrue(slots.data.get("slots"), slots.data)
        start_time = slots.data["slots"][0]["start_time"]

        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": tomorrow.isoformat(),
                "start_time": start_time,
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_verified_patient_can_book(self):
        user, _ = self._register_patient("booker@test.com", code="333333")
        self._complete_booking_profile(user)
        self.client.post(
            "/api/users/register/confirm-code/",
            {"email": user.email, "code": "333333"},
            format="json",
        )
        user.refresh_from_db()
        self.client.force_authenticate(user=user)
        tomorrow = timezone.localdate() + timedelta(days=2)
        while tomorrow.weekday() == 6:
            tomorrow += timedelta(days=1)

        slots = self.client.get(
            f"/api/appointments/slots/compatible/?procedure_ids={self.procedure.id}&date={tomorrow.isoformat()}"
        )
        self.assertEqual(slots.status_code, status.HTTP_200_OK)
        self.assertTrue(slots.data.get("slots"), slots.data)
        start_time = slots.data["slots"][0]["start_time"]

        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": tomorrow.isoformat(),
                "start_time": start_time,
                "procedure_ids": [self.procedure.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_password_reset_still_works(self):
        user, _ = self._register_patient("reset@test.com")
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        response = self.client.post(
            "/api/users/password/reset/",
            {
                "uid": uid,
                "token": token,
                "new_password": "NewPass456!",
                "new_password_confirm": "NewPass456!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
