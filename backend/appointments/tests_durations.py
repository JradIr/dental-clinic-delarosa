from datetime import date, datetime, timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.durations import scheduled_duration_minutes
from appointments.models import Appointment, Procedure
from appointments.services import generate_time_slots, get_procedure_duration_and_total
from users.models import PatientProfile, Role, User, UserRole


def _future_clinic_day():
    day = timezone.localdate() + timedelta(days=10)
    while day.weekday() == 6:
        day += timedelta(days=1)
    return day


def _complete_booking_profile(user):
    User.objects.filter(pk=user.pk).update(phone="09171234567")
    user.phone = "09171234567"
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    profile.date_of_birth = date(1995, 5, 15)
    profile.save(update_fields=["date_of_birth"])
    user.__dict__.pop("patient_profile", None)
    return user


class ChairDurationTests(TestCase):
    def test_catalog_uses_one_hour_and_three_hour_visits(self):
        consultation = Procedure.objects.get(slug="consultation")
        cleaning = Procedure.objects.get(slug="cleaning")
        braces = Procedure.objects.get(slug="braces-orthodontics")

        self.assertEqual(consultation.name, "Consultation")
        self.assertTrue(consultation.is_active)
        self.assertEqual(consultation.duration_minutes, 60)
        self.assertEqual(scheduled_duration_minutes(consultation), 60)
        self.assertEqual(cleaning.duration_minutes, 60)
        self.assertEqual(scheduled_duration_minutes(cleaning), 60)
        self.assertEqual(braces.duration_minutes, 180)
        self.assertEqual(scheduled_duration_minutes(braces), 180)

    def test_ordinary_procedure_stored_as_half_hour_still_books_one_hour(self):
        whitening = Procedure.objects.create(
            name="Whitening",
            slug="whitening-duration-test",
            category="minor",
            duration_minutes=30,
            price=Decimal("800.00"),
            is_active=True,
        )
        _procedures, duration, _total = get_procedure_duration_and_total([whitening.id])
        self.assertEqual(scheduled_duration_minutes(whitening), 60)
        self.assertEqual(duration, 60)

    def test_braces_name_stays_three_hours(self):
        braces = Procedure.objects.create(
            name="Braces/Orthodontics",
            slug="braces-duration-copy",
            category="major",
            duration_minutes=30,
            price=Decimal("50000.00"),
            is_active=True,
        )
        _procedures, duration, _total = get_procedure_duration_and_total([braces.id])
        self.assertEqual(scheduled_duration_minutes(braces), 180)
        self.assertEqual(duration, 180)

    def test_one_hour_slots_start_on_the_hour_and_touch(self):
        day = _future_clinic_day()
        slots = generate_time_slots(day, 60)
        starts = [slot["start_time"] for slot in slots]

        self.assertIn("09:00", starts)
        self.assertIn("11:00", starts)
        self.assertIn("13:00", starts)
        self.assertNotIn("09:30", starts)
        self.assertNotIn("11:30", starts)
        self.assertNotIn("12:00", starts)
        self.assertNotIn("12:30", starts)
        self.assertTrue(all(start.endswith(":00") for start in starts))

        for previous, nxt in zip(slots, slots[1:]):
            self.assertTrue(previous["start_time"].endswith(":00"))
            self.assertEqual(
                _minutes(previous["end_time"]) - _minutes(previous["start_time"]),
                60,
            )
            if previous["end_time"] == "12:00" and nxt["start_time"] == "13:00":
                continue
            self.assertEqual(previous["end_time"], nxt["start_time"])

    def test_booked_hour_does_not_leave_a_half_hour_hole(self):
        day = _future_clinic_day()
        patient = User.objects.create_user(
            email="chair-gap@test.com",
            password="TestPass123!",
            first_name="Gap",
            last_name="Test",
        )
        Appointment.objects.create(
            patient=patient,
            appointment_date=day,
            start_time=datetime.strptime("10:00", "%H:%M").time(),
            end_time=datetime.strptime("11:00", "%H:%M").time(),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
        )

        slots = generate_time_slots(day, 60)
        starts = [slot["start_time"] for slot in slots]
        self.assertNotIn("10:00", starts)
        self.assertNotIn("10:30", starts)
        follow = next(slot for slot in slots if slot["start_time"] == "11:00")
        self.assertEqual(follow["end_time"], "12:00")

    def test_braces_slots_are_three_hours_on_the_same_grid(self):
        day = _future_clinic_day()
        slots = generate_time_slots(day, 180)
        by_start = {slot["start_time"]: slot["end_time"] for slot in slots}

        self.assertEqual(by_start["09:00"], "12:00")
        self.assertEqual(by_start["13:00"], "16:00")
        self.assertEqual(by_start["15:00"], "18:00")
        self.assertNotIn("09:30", by_start)
        self.assertNotIn("12:30", by_start)
        self.assertTrue(all(start.endswith(":00") for start in by_start))
        for start, end in by_start.items():
            self.assertEqual(_minutes(end) - _minutes(start), 180)

        patient = User.objects.create_user(
            email="chair-braces@test.com",
            password="TestPass123!",
            first_name="Brace",
            last_name="Test",
        )
        Appointment.objects.create(
            patient=patient,
            appointment_date=day,
            start_time=datetime.strptime("13:00", "%H:%M").time(),
            end_time=datetime.strptime("16:00", "%H:%M").time(),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=180,
            total_amount=Decimal("50000.00"),
        )
        hour_slots = generate_time_slots(day, 60)
        hour_starts = [slot["start_time"] for slot in hour_slots]
        self.assertNotIn("13:00", hour_starts)
        self.assertNotIn("14:30", hour_starts)
        self.assertNotIn("15:30", hour_starts)
        follow = next(slot for slot in hour_slots if slot["start_time"] == "16:00")
        self.assertEqual(follow["end_time"], "17:00")


def _minutes(clock):
    hour, minute = clock.split(":")
    return int(hour) * 60 + int(minute)


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PatientServiceDurationApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="duration-patient@test.com",
            password="TestPass123!",
            first_name="Due",
            last_name="Ration",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(cls.patient)
        cls.day = _future_clinic_day()

    def test_consultation_is_on_the_patient_service_list(self):
        self.client.force_authenticate(self.patient)
        response = self.client.get("/api/appointments/procedures/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        consultation = next(row for row in response.data if row["slug"] == "consultation")
        braces = next(row for row in response.data if row["slug"] == "braces-orthodontics")
        ordinary = [
            row
            for row in response.data
            if row["slug"] != "braces-orthodontics"
        ]

        self.assertEqual(consultation["name"], "Consultation")
        self.assertEqual(consultation["duration_minutes"], 60)
        self.assertEqual(consultation["duration_hours"], 1)
        self.assertEqual(braces["duration_minutes"], 180)
        self.assertEqual(braces["duration_hours"], 3)
        self.assertTrue(all(row["duration_minutes"] == 60 for row in ordinary))

    def test_patient_books_consultation_for_one_hour(self):
        consultation = Procedure.objects.get(slug="consultation")
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "10:00",
                "procedure_ids": [consultation.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["total_duration_minutes"], 60)
        self.assertEqual(response.data["end_time"], "11:00:00")
        self.assertEqual(response.data["procedures"][0]["duration_minutes"], 60)

        slots = generate_time_slots(self.day, 60)
        starts = [slot["start_time"] for slot in slots]
        self.assertNotIn("10:00", starts)
        self.assertNotIn("10:30", starts)
        self.assertIn("11:00", starts)

    def test_patient_books_braces_for_three_hours(self):
        braces = Procedure.objects.get(slug="braces-orthodontics")
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "procedure_ids": [braces.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["total_duration_minutes"], 180)
        self.assertEqual(response.data["end_time"], "12:00:00")
        self.assertEqual(response.data["procedures"][0]["duration_minutes"], 180)

        slots = generate_time_slots(self.day, 180)
        starts = [slot["start_time"] for slot in slots]
        self.assertNotIn("09:00", starts)
        self.assertNotIn("09:30", starts)
        self.assertIn("13:00", starts)
