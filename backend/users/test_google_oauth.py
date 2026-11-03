from datetime import timedelta
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from users.login_lockout import LOCK_DETAIL
from users.models import Role, User, UserRole
from users.google_oauth import STAFF_NOT_PATIENT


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
        self.assertFalse(User.objects.filter(email="google.patient@gmail.com").exists())

    def test_new_patient_is_created_and_token_works(self):
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertIn("user", response.data)
        user = User.objects.get(email="google.patient@gmail.com")
        self.assertEqual(list(user.role_slugs), ["user"])
        self.assertIsNotNone(user.email_verified_at)
        self.assertFalse(user.has_usable_password())
        self.assertFalse(user.signup_otp_hash)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        me = self.client.get("/api/users/me/")
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data["email"], "google.patient@gmail.com")

    def test_existing_patient_is_linked(self):
        existing = User.objects.create_user(
            email="google.patient@gmail.com",
            password="TestPass123!",
            first_name="Existing",
            last_name="Patient",
        )
        UserRole.objects.create(user=existing, role=Role.objects.get(slug=Role.USER))
        with patch("users.google_oauth.verify_google_id_token", return_value=GOOGLE_IDINFO):
            response = self.client.post(
                "/api/users/google/",
                {"credential": "fake-google-id-token"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(User.objects.filter(email__iexact="google.patient@gmail.com").count(), 1)
        existing.refresh_from_db()
        self.assertIsNotNone(existing.email_verified_at)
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
        self.assertIn(STAFF_NOT_PATIENT, str(response.data))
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
