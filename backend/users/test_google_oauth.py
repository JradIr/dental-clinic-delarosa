from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Procedure
from users.models import PatientProfile, Role, User, UserRole
from users.google_oauth import (
    GOOGLE_ACCOUNT_UNAVAILABLE,
    GOOGLE_EMAIL_UNVERIFIED,
    GOOGLE_FAILED,
    STAFF_NOT_PATIENT,
)


GOOGLE_USERINFO = {
    "email": "google.patient@gmail.com",
    "email_verified": True,
    "given_name": "Gita",
    "family_name": "Patient",
}

GOOGLE_ACCESS_TOKEN = {"access_token": "fake-google-access-token"}


@override_settings(
    ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"],
    GOOGLE_OAUTH_CLIENT_ID="test-google-client.apps.googleusercontent.com",
)
class GoogleLoginTests(APITestCase):
    def test_invalid_token_is_rejected(self):
        with patch(
            "users.google_oauth.urllib.request.urlopen",
            side_effect=OSError("bad token"),
        ):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_FAILED})
        self.assertFalse(User.objects.filter(email="google.patient@gmail.com").exists())

    def test_unknown_google_email_creates_verified_patient(self):
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertNotIn("create an account first", str(response.data).lower())
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        user = User.objects.get(email__iexact="google.patient@gmail.com")
        self.assertEqual(user.first_name, "Gita")
        self.assertEqual(user.last_name, "Patient")
        self.assertIsNotNone(user.email_verified_at)
        self.assertFalse(user.signup_otp_hash)
        self.assertFalse(user.has_usable_password())
        self.assertIn("user", user.role_slugs)
        self.assertEqual(response.data["user"]["id"], user.id)
        self.assertIn("user", response.data["user"]["role_slugs"])

    def test_existing_patient_is_linked(self):
        existing = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Existing",
            last_name="Patient",
        )
        existing.signup_otp_hash = "pending-hash"
        existing.save(update_fields=["signup_otp_hash", "updated_at"])
        UserRole.objects.create(user=existing, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)
        existing.refresh_from_db()
        self.assertIsNotNone(existing.email_verified_at)
        self.assertFalse(existing.signup_otp_hash)
        self.assertEqual(existing.first_name, "Existing")
        self.assertEqual(existing.last_name, "Patient")
        self.assertEqual(response.data["user"]["id"], existing.id)

    def test_staff_email_is_rejected(self):
        staff = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Staff",
            last_name="User",
            is_staff=True,
        )
        UserRole.objects.create(user=staff, role=Role.objects.get(slug=Role.RECEPTIONIST))
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": STAFF_NOT_PATIENT})
        self.assertNotIn("access", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)

    def test_locked_patient_google_sign_in_clears_lock(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Lock",
            last_name="Patient",
            failed_login_count=5,
            last_failed_login_at=timezone.now(),
            locked_until=timezone.now() + timedelta(minutes=10),
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertEqual(response.data["user"]["id"], user.id)
        user.refresh_from_db()
        self.assertEqual(user.failed_login_count, 0)
        self.assertIsNone(user.last_failed_login_at)
        self.assertIsNone(user.locked_until)

    def test_unverified_google_email_is_rejected(self):
        unverified = {**GOOGLE_USERINFO, "email_verified": False}
        with patch("users.google_oauth._request_google_userinfo", return_value=unverified):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_EMAIL_UNVERIFIED})
        self.assertFalse(User.objects.filter(email__iexact="google.patient@gmail.com").exists())

    def test_inactive_user_cannot_sign_in_or_create_another_account(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Inactive",
            last_name="Patient",
            is_active=False,
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_ACCOUNT_UNAVAILABLE})
        self.assertNotIn("create an account first", str(response.data).lower())
        self.assertNotIn("access", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)

    def test_deleted_user_cannot_sign_in_or_create_another_account(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Deleted",
            last_name="Patient",
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        user.deleted_at = timezone.now()
        user.save(update_fields=["deleted_at", "updated_at"])
        with patch("users.google_oauth.fetch_google_userinfo", return_value=GOOGLE_USERINFO):
            response = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_ACCOUNT_UNAVAILABLE})
        self.assertNotIn("create an account first", str(response.data).lower())
        self.assertNotIn("access", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)

    def test_google_signup_without_names_cannot_book_until_profile_complete(self):
        nameless = {
            "email": "google.noname@gmail.com",
            "email_verified": True,
            "given_name": "",
            "family_name": "",
        }
        with patch("users.google_oauth.fetch_google_userinfo", return_value=nameless):
            created = self.client.post(
                "/api/users/google/",
                GOOGLE_ACCESS_TOKEN,
                format="json",
            )
        self.assertEqual(created.status_code, status.HTTP_200_OK, created.data)
        user = User.objects.get(email__iexact="google.noname@gmail.com")
        self.assertEqual(user.first_name, "")
        self.assertEqual(user.last_name, "")

        procedure, _ = Procedure.objects.get_or_create(
            slug="google-signup-cleaning",
            defaults={
                "name": "Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("500.00"),
            },
        )
        booking_date = timezone.localdate() + timedelta(days=1)
        while booking_date.weekday() == 6:
            booking_date += timedelta(days=1)
        payload = {
            "appointment_date": booking_date.isoformat(),
            "start_time": "09:00",
            "procedure_ids": [procedure.id],
            "booking_type": "pencil",
        }

        self.client.force_authenticate(user=user)
        missing = self.client.post("/api/appointments/", payload, format="json")
        self.assertEqual(missing.status_code, status.HTTP_400_BAD_REQUEST)
        detail = str(missing.data).lower()
        self.assertIn("phone number", detail)
        self.assertIn("date of birth", detail)
        self.assertIn("first name", detail)
        self.assertIn("last name", detail)

        User.objects.filter(pk=user.pk).update(
            phone="09171234567",
            first_name="Gita",
            last_name="Patient",
        )
        user.refresh_from_db()
        profile, _ = PatientProfile.objects.get_or_create(user=user)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])
        user.__dict__.pop("patient_profile", None)

        with patch("appointments.serializers.assert_slot_available"):
            booked = self.client.post("/api/appointments/", payload, format="json")
        self.assertEqual(booked.status_code, status.HTTP_201_CREATED, booked.data)
