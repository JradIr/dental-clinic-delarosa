from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import BRACES_PLAN_MONTHS
from appointments.models import Appointment, Procedure
from appointments.services import (
    add_calendar_months_clamped,
    generate_time_slots,
    last_ordinary_bookable_date,
)
from users.models import PatientProfile, Role, User, UserRole


def _clinic_day_on_or_before(limit):
    candidate = limit
    while candidate.weekday() == 6:
        candidate -= timedelta(days=1)
    return candidate


def _clinic_day_after(limit):
    candidate = limit + timedelta(days=1)
    while candidate.weekday() == 6:
        candidate += timedelta(days=1)
    return candidate


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class OrdinaryBookingWindowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="window-patient@test.com",
            password="TestPass123!",
            first_name="Win",
            last_name="Dow",
            phone="09171234567",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])

        cls.cleaning = Procedure.objects.filter(is_active=True).exclude(
            slug="braces-orthodontics"
        ).first()
        cls.braces = Procedure.objects.get(slug="braces-orthodontics")

    def setUp(self):
        self.client.force_authenticate(user=self.patient)
        self.today = timezone.localdate()
        self.last_day = last_ordinary_bookable_date(self.today)
        self.inside = _clinic_day_on_or_before(self.last_day)
        if self.inside < self.today:
            self.inside = self.today
            while self.inside.weekday() == 6:
                self.inside += timedelta(days=1)
        self.outside = _clinic_day_after(self.last_day)

    def _book(self, visit_date, procedure):
        slots = generate_time_slots(visit_date, procedure.duration_minutes)
        self.assertTrue(slots)
        with patch("notifications.services._try_send_email"):
            return self.client.post(
                "/api/appointments/",
                {
                    "appointment_date": visit_date.isoformat(),
                    "start_time": slots[0]["start_time"],
                    "procedure_ids": [procedure.id],
                    "booking_type": "pencil",
                },
                format="json",
            )

    def test_january_31_clamps_to_last_day_of_april(self):
        self.assertEqual(
            add_calendar_months_clamped(date(2026, 1, 31), 3),
            date(2026, 4, 30),
        )

    def test_date_inside_the_window_is_accepted(self):
        response = self._book(self.inside, self.cleaning)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["appointment_date"], self.inside.isoformat())

    def test_date_past_the_window_is_rejected(self):
        response = self._book(self.outside, self.cleaning)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("appointment_date", response.data)
        self.assertIn("3 months", str(response.data).lower())
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.patient,
                appointment_date=self.outside,
            ).exists()
        )

        waiting = self.client.post(
            "/api/appointments/waiting-list/",
            {
                "preferred_date": self.outside.isoformat(),
                "preferred_start_time": "09:00",
            },
            format="json",
        )
        self.assertEqual(waiting.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("preferred_date", waiting.data)

        created = self._book(self.inside, self.cleaning)
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.data)
        moved = self.client.post(
            f"/api/appointments/{created.data['id']}/reschedule/",
            {
                "appointment_date": self.outside.isoformat(),
                "start_time": "09:00",
                "reschedule_reason": "schedule_conflict",
            },
            format="json",
        )
        self.assertEqual(moved.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("appointment_date", moved.data)

    def test_braces_series_still_extends_beyond_three_months(self):
        response = self._book(self.inside, self.braces)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["series_role"], "braces_first")
        monthly = Appointment.objects.filter(
            patient=self.patient,
            series_role="braces_monthly",
            appointment_date__gt=self.last_day,
        )
        self.assertFalse(monthly.exists())

        from appointments.braces_schedule import activate_braces_monthly_schedule

        first = Appointment.objects.get(pk=response.data["id"])
        activate_braces_monthly_schedule(first)
        monthly = Appointment.objects.filter(
            patient=self.patient,
            series_role="braces_monthly",
            appointment_date__gt=self.last_day,
        )
        self.assertTrue(monthly.exists())
        self.assertGreaterEqual(monthly.count(), BRACES_PLAN_MONTHS - 3)
        later = monthly.order_by("appointment_date").first()
        self.assertGreater(later.appointment_date, self.last_day)
        self.assertEqual(later.status, Appointment.Status.CONFIRMED)
