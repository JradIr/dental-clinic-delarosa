from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure
from appointments.services import SlotUnavailableError, assert_slot_available, generate_time_slots
from users.models import PatientProfile, Role, User, UserRole


def _future_clinic_day():
    day = timezone.localdate() + timedelta(days=10)
    while day.weekday() == 6:
        day += timedelta(days=1)
    return day


def _clock(value):
    return datetime.strptime(value, "%H:%M").time()


def _ranges_overlap(start_a, end_a, start_b, end_b):
    return start_a < end_b and end_a > start_b


def _book(patient, day, start, end, *, status, duration):
    return Appointment.objects.create(
        patient=patient,
        appointment_date=day,
        start_time=_clock(start),
        end_time=_clock(end),
        status=status,
        total_duration_minutes=duration,
        total_amount=Decimal("500.00"),
    )


class ChairOverlapTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="overlap-patient@test.com",
            password="TestPass123!",
            first_name="Over",
            last_name="Lap",
        )
        cls.day = _future_clinic_day()

    def test_one_hour_slot_inside_braces_block_is_hidden(self):
        _book(
            self.patient,
            self.day,
            "09:00",
            "12:00",
            status=Appointment.Status.CONFIRMED,
            duration=180,
        )

        slots = generate_time_slots(self.day, 60)
        for slot in slots:
            self.assertFalse(
                _ranges_overlap(slot["start_time"], slot["end_time"], "09:00", "12:00"),
                slot,
            )
        starts = {slot["start_time"] for slot in slots}
        self.assertNotIn("09:00", starts)
        self.assertNotIn("10:00", starts)
        self.assertNotIn("11:00", starts)
        self.assertIn("13:00", starts)

        with self.assertRaises(SlotUnavailableError):
            assert_slot_available(self.day, _clock("10:00"), _clock("11:00"))

    def test_braces_slot_covering_existing_one_hour_visit_is_hidden(self):
        _book(
            self.patient,
            self.day,
            "14:00",
            "15:00",
            status=Appointment.Status.CONFIRMED,
            duration=60,
        )

        slots = generate_time_slots(self.day, 180)
        for slot in slots:
            self.assertFalse(
                _ranges_overlap(slot["start_time"], slot["end_time"], "14:00", "15:00"),
                slot,
            )
        starts = {slot["start_time"] for slot in slots}
        self.assertNotIn("13:00", starts)
        self.assertNotIn("14:00", starts)
        self.assertIn("15:00", starts)

        with self.assertRaises(SlotUnavailableError):
            assert_slot_available(self.day, _clock("13:00"), _clock("16:00"))

    def test_lunch_and_pencil_hold_still_block_slots(self):
        open_slots = generate_time_slots(self.day, 60)
        for slot in open_slots:
            self.assertFalse(
                _ranges_overlap(slot["start_time"], slot["end_time"], "12:00", "13:00"),
                slot,
            )

        hold = _book(
            self.patient,
            self.day,
            "10:00",
            "11:00",
            status=Appointment.Status.PENCIL_BOOKED,
            duration=60,
        )
        hold.pencil_expires_at = timezone.now() + timedelta(hours=4)
        hold.save(update_fields=["pencil_expires_at"])

        hour_starts = {slot["start_time"] for slot in generate_time_slots(self.day, 60)}
        braces_starts = {slot["start_time"] for slot in generate_time_slots(self.day, 180)}
        self.assertNotIn("10:00", hour_starts)
        self.assertNotIn("09:00", braces_starts)
        for slot in generate_time_slots(self.day, 60):
            self.assertFalse(
                _ranges_overlap(slot["start_time"], slot["end_time"], "12:00", "13:00"),
                slot,
            )


def _complete_booking_profile(user):
    User.objects.filter(pk=user.pk).update(phone="09171234567")
    user.phone = "09171234567"
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    profile.date_of_birth = date(1995, 5, 15)
    profile.save(update_fields=["date_of_birth"])
    user.__dict__.pop("patient_profile", None)
    return user


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class ChairOverlapApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="overlap-api@test.com",
            password="TestPass123!",
            first_name="Api",
            last_name="Overlap",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(cls.patient)
        cls.other = User.objects.create_user(
            email="overlap-other@test.com",
            password="TestPass123!",
            first_name="Other",
            last_name="Chair",
        )
        cls.hour = Procedure.objects.create(
            name="Overlap Cleaning",
            slug="overlap-cleaning",
            category="minor",
            duration_minutes=60,
            price=Decimal("500.00"),
            is_active=True,
        )
        cls.braces = Procedure.objects.create(
            name="Overlap Braces",
            slug="overlap-braces",
            category="major",
            duration_minutes=180,
            price=Decimal("50000.00"),
            is_active=True,
        )
        cls.day = _future_clinic_day()

    def test_patient_cannot_book_one_hour_inside_braces_block(self):
        _book(
            self.other,
            self.day,
            "09:00",
            "12:00",
            status=Appointment.Status.CONFIRMED,
            duration=180,
        )
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "10:00",
                "procedure_ids": [self.hour.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, response.data)
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.patient,
                appointment_date=self.day,
                start_time=time(10, 0),
            ).exists()
        )

    def test_patient_cannot_book_braces_over_one_hour_visit(self):
        _book(
            self.other,
            self.day,
            "14:00",
            "15:00",
            status=Appointment.Status.PENCIL_BOOKED,
            duration=60,
        )
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "13:00",
                "procedure_ids": [self.braces.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, response.data)
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.patient,
                appointment_date=self.day,
            ).exists()
        )
