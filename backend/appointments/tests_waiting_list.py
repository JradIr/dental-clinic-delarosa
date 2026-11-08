from datetime import date, time

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import WaitingListEntry
from users.models import Role, User, UserRole


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class WaitingListPreferredTimeTests(APITestCase):
    def setUp(self):
        self.patient = User.objects.create_user(
            email="wait-patient@test.com",
            password="TestPass123!",
            first_name="Wait",
            last_name="Patient",
        )
        UserRole.objects.create(
            user=self.patient,
            role=Role.objects.get(slug=Role.USER),
        )
        self.client.force_authenticate(self.patient)
        self.preferred_date = date(2026, 11, 9)

    def test_request_without_preferred_time_is_rejected(self):
        response = self.client.post(
            "/api/appointments/waiting-list/",
            {
                "preferred_date": self.preferred_date.isoformat(),
                "notes": "Any morning",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("preferred_start_time", response.data)
        self.assertFalse(
            WaitingListEntry.objects.filter(patient=self.patient).exists()
        )

    def test_request_with_date_and_time_is_saved(self):
        response = self.client.post(
            "/api/appointments/waiting-list/",
            {
                "preferred_date": self.preferred_date.isoformat(),
                "preferred_start_time": "09:00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        entry = WaitingListEntry.objects.get(patient=self.patient)
        self.assertEqual(entry.preferred_date, self.preferred_date)
        self.assertEqual(entry.preferred_start_time, time(9, 0))
        self.assertEqual(str(response.data["preferred_start_time"]), "09:00:00")
