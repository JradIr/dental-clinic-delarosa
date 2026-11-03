from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from users.login_lockout import (
    LOCK_DETAIL,
    PATIENT_UNKNOWN,
    PATIENT_WRONG_PASSWORD,
    STAFF_GENERIC,
)
from users.models import Role, User, UserRole


def _error_message(data):
    if isinstance(data, dict):
        for key in ("detail", "non_field_errors"):
            if key in data:
                val = data[key]
                if isinstance(val, (list, tuple)):
                    return str(val[0])
                return str(val)
    return str(data)


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class LoginLockoutTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="lock-patient@test.com",
            password="TestPass123!",
            first_name="Lock",
            last_name="Patient",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        cls.staff = User.objects.create_user(
            email="lock-staff@test.com",
            password="TestPass123!",
            first_name="Lock",
            last_name="Staff",
            is_staff=True,
        )
        UserRole.objects.create(user=cls.staff, role=Role.objects.get(slug=Role.RECEPTIONIST))

    def _login(self, email, password, portal=None):
        payload = {"email": email, "password": password}
        if portal is not None:
            payload["portal"] = portal
        return self.client.post("/api/users/token/", payload, format="json")

    def test_patient_unknown_email(self):
        before = User.objects.count()
        response = self._login("missing@test.com", "TestPass123!", portal="patient")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(_error_message(response.data), PATIENT_UNKNOWN)
        self.assertEqual(User.objects.count(), before)

    def test_patient_wrong_password(self):
        response = self._login(self.patient.email, "WrongPass123!", portal="patient")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(_error_message(response.data), PATIENT_WRONG_PASSWORD)

    def test_patient_fifth_failure_is_429(self):
        for i in range(4):
            response = self._login(self.patient.email, "WrongPass123!", portal="patient")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, i)
            self.assertEqual(_error_message(response.data), PATIENT_WRONG_PASSWORD)
        locked = self._login(self.patient.email, "WrongPass123!", portal="patient")
        self.assertEqual(locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(set(locked.data.keys()), {"detail", "retry_after"})
        self.assertEqual(locked.data["detail"], LOCK_DETAIL)
        self.assertIsInstance(locked.data["retry_after"], int)
        self.assertGreaterEqual(locked.data["retry_after"], 1)
        self.assertEqual(locked["Retry-After"], str(locked.data["retry_after"]))

        still_locked = self._login(self.patient.email, "TestPass123!", portal="patient")
        self.assertEqual(still_locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        user = User.objects.get(pk=self.patient.pk)
        User.objects.filter(pk=user.pk).update(
            locked_until=timezone.now() - timedelta(seconds=1)
        )
        ok = self._login(self.patient.email, "TestPass123!", portal="patient")
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.failed_login_count, 0)
        self.assertIsNone(user.last_failed_login_at)
        self.assertIsNone(user.locked_until)

    def test_staff_wrong_password_on_patient_portal_is_hidden(self):
        response = self._login(self.staff.email, "WrongPass123!", portal="patient")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(_error_message(response.data), PATIENT_UNKNOWN)

    def test_staff_correct_password_on_patient_portal_returns_tokens(self):
        response = self._login(self.staff.email, "TestPass123!", portal="patient")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)

    def test_staff_login_generic_400_and_locks_on_third(self):
        for i in range(2):
            response = self._login(self.staff.email, "WrongPass123!")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, i)
            self.assertEqual(_error_message(response.data), STAFF_GENERIC)
        locked = self._login(self.staff.email, "WrongPass123!")
        self.assertEqual(locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(locked.data["detail"], LOCK_DETAIL)
        hidden = self._login(self.staff.email, "WrongPass123!", portal="patient")
        self.assertEqual(hidden.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(_error_message(hidden.data), PATIENT_UNKNOWN)

    def test_successful_login_clears_count(self):
        self._login(self.patient.email, "WrongPass123!", portal="patient")
        self._login(self.patient.email, "WrongPass123!", portal="patient")
        user = User.objects.get(pk=self.patient.pk)
        self.assertEqual(user.failed_login_count, 2)
        ok = self._login(self.patient.email, "TestPass123!", portal="patient")
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.failed_login_count, 0)
        self.assertIsNone(user.last_failed_login_at)
        self.assertIsNone(user.locked_until)

    def test_failure_older_than_15_minutes_starts_count_at_1(self):
        self._login(self.patient.email, "WrongPass123!", portal="patient")
        User.objects.filter(pk=self.patient.pk).update(
            failed_login_count=4,
            last_failed_login_at=timezone.now() - timedelta(minutes=16),
            locked_until=None,
        )
        response = self._login(self.patient.email, "WrongPass123!", portal="patient")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(_error_message(response.data), PATIENT_WRONG_PASSWORD)
        user = User.objects.get(pk=self.patient.pk)
        self.assertEqual(user.failed_login_count, 1)
        self.assertIsNone(user.locked_until)

    def test_in_use_does_not_count_as_failed_password(self):
        first = self._login(self.staff.email, "TestPass123!")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        User.objects.filter(pk=self.staff.pk).update(failed_login_count=2)
        second = self._login(self.staff.email, "TestPass123!")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())
        user = User.objects.get(pk=self.staff.pk)
        self.assertEqual(user.failed_login_count, 0)
        self.assertIsNone(user.locked_until)
