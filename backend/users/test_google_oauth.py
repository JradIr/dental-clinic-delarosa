from datetime import timedelta
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from users.login_lockout import LOCK_DETAIL
from users.models import Role, User, UserRole
from users.google_oauth import (
    GOOGLE_EMAIL_UNVERIFIED,
    GOOGLE_FAILED,
    GOOGLE_NO_ACCOUNT,
    STAFF_NOT_PATIENT,
)


GOOGLE_IDINFO = {
    "email": "google.patient@gmail.com",
    "email_verified": True,
    "given_name": "Gita",
    "family_name": "Patient",
}


@override_settings(
    ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"],
    GOOGLE_OAUTH_CLIENT_ID="test-google-client.apps.googleusercontent.com",
)
class GoogleLoginTests(APITestCase):
    def test_invalid_token_is_rejected(self):
        with patch(
            "users.google_oauth.id_token.verify_oauth2_token",
            side_effect=ValueError("bad token"),
        ):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "not-a-real-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_FAILED})
        self.assertFalse(User.objects.filter(email="google.patient@gmail.com").exists())

    def test_unknown_google_email_does_not_create_user(self):
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_NO_ACCOUNT})
        self.assertFalse(User.objects.filter(email__iexact="google.patient@gmail.com").exists())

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
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)
        existing.refresh_from_db()
        self.assertIsNotNone(existing.email_verified_at)
        self.assertFalse(existing.signup_otp_hash)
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
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": STAFF_NOT_PATIENT})
        self.assertNotIn("access", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)

    def test_locked_patient_gets_429(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Lock",
            last_name="Patient",
            locked_until=timezone.now() + timedelta(minutes=10),
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(response.data["detail"], LOCK_DETAIL)
        self.assertIn("retry_after", response.data)
        self.assertNotIn("access", response.data)

    def test_unverified_google_email_is_rejected(self):
        unverified = {**GOOGLE_IDINFO, "email_verified": False}
        with patch("users.google_oauth.id_token.verify_oauth2_token", return_value=unverified):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_EMAIL_UNVERIFIED})
        self.assertFalse(User.objects.filter(email__iexact="google.patient@gmail.com").exists())

    def test_inactive_user_is_treated_as_no_account(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Inactive",
            last_name="Patient",
            is_active=False,
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_NO_ACCOUNT})
        self.assertNotIn("access", response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)

    def test_deleted_user_is_treated_as_no_account(self):
        user = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Deleted",
            last_name="Patient",
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        user.deleted_at = timezone.now()
        user.save(update_fields=["deleted_at", "updated_at"])
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data, {"detail": GOOGLE_NO_ACCOUNT})
        self.assertNotIn("access", response.data)
