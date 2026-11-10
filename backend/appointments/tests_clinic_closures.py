from datetime import date, datetime, time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.clinic_config import add_clinic_open_hours
from appointments.models import Appointment, ClinicClosure, Procedure
from appointments.services import generate_time_slots, is_clinic_day
from users.models import PatientProfile, Role, User, UserRole


def _clinic_day(days_ahead=3):
    candidate = timezone.localdate() + timedelta(days=days_ahead)
    while candidate.weekday() == 6:
        candidate += timedelta(days=1)
    return candidate


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class ClinicClosureTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="close-patient@test.com",
            password="TestPass123!",
            first_name="Pat",
            last_name="Ient",
            phone="09175550000",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1994, 4, 4)
        profile.save(update_fields=["date_of_birth"])

        cls.receptionist = User.objects.create_user(
            email="close-recep@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )

        cls.dentist = User.objects.create_user(
            email="close-dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
        )
        UserRole.objects.create(
            user=cls.dentist,
            role=Role.objects.get(slug=Role.DENTIST),
        )

        cls.admin = User.objects.create_user(
            email="close-admin@test.com",
            password="TestPass123!",
            first_name="Ada",
            last_name="Min",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))

        cls.procedure = Procedure.objects.filter(is_active=True).exclude(
            slug="braces-orthodontics"
        ).first()

    def _book(self, user, visit_date, start="09:00"):
        self.client.force_authenticate(user)
        with patch("notifications.services._try_send_email"):
            return self.client.post(
                "/api/appointments/" if not user.is_clinic_staff else "/api/appointments/staff/",
                {
                    **(
                        {"patient_id": self.patient.id}
                        if user.is_clinic_staff
                        else {}
                    ),
                    "appointment_date": visit_date.isoformat(),
                    "start_time": start,
                    "procedure_ids": [self.procedure.id],
                    "booking_type": "pencil",
                },
                format="json",
            )

    def test_dentist_can_close_and_open_a_weekday(self):
        day = _clinic_day()
        self.client.force_authenticate(self.dentist)
        closed = self.client.post(
            "/api/appointments/staff/closures/",
            {"date": day.isoformat(), "reason": "Holiday"},
            format="json",
        )
        self.assertEqual(closed.status_code, status.HTTP_201_CREATED, closed.data)
        self.assertFalse(is_clinic_day(day))
        self.assertEqual(generate_time_slots(day, 30), [])

        schedule = self.client.get(f"/api/appointments/staff/schedule/?date={day.isoformat()}")
        self.assertEqual(schedule.status_code, status.HTTP_200_OK)
        self.assertEqual(schedule.data["closure"]["reason"], "Holiday")
        self.assertTrue(schedule.data["can_manage_closure"])

        opened = self.client.delete(f"/api/appointments/staff/closures/{day.isoformat()}/")
        self.assertEqual(opened.status_code, status.HTTP_204_NO_CONTENT)
        self.assertTrue(is_clinic_day(day))
        self.assertTrue(generate_time_slots(day, 30))

    def test_admin_can_close_a_weekday(self):
        day = _clinic_day(4)
        self.client.force_authenticate(self.admin)
        closed = self.client.post(
            "/api/appointments/staff/closures/",
            {"date": day.isoformat(), "reason": "Outing"},
            format="json",
        )
        self.assertEqual(closed.status_code, status.HTTP_201_CREATED, closed.data)

    def test_receptionist_cannot_close_or_open(self):
        day = _clinic_day()
        ClinicClosure.objects.create(closed_date=day, reason="Birthday")
        self.client.force_authenticate(self.receptionist)
        denied = self.client.post(
            "/api/appointments/staff/closures/",
            {"date": _clinic_day(5).isoformat(), "reason": "Holiday"},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
        opened = self.client.delete(f"/api/appointments/staff/closures/{day.isoformat()}/")
        self.assertEqual(opened.status_code, status.HTTP_403_FORBIDDEN)
        schedule = self.client.get(f"/api/appointments/staff/schedule/?date={day.isoformat()}")
        self.assertEqual(schedule.status_code, status.HTTP_200_OK)
        self.assertFalse(schedule.data["can_manage_closure"])
        self.assertEqual(schedule.data["closure"]["reason"], "Birthday")

    def test_sunday_cannot_be_closed_or_opened(self):
        sunday = timezone.localdate()
        while sunday.weekday() != 6:
            sunday += timedelta(days=1)
        self.client.force_authenticate(self.dentist)
        closed = self.client.post(
            "/api/appointments/staff/closures/",
            {"date": sunday.isoformat(), "reason": "Holiday"},
            format="json",
        )
        self.assertEqual(closed.status_code, status.HTTP_400_BAD_REQUEST)
        opened = self.client.delete(f"/api/appointments/staff/closures/{sunday.isoformat()}/")
        self.assertEqual(opened.status_code, status.HTTP_400_BAD_REQUEST)

    def test_closed_date_rejects_patient_staff_and_waiting_list(self):
        day = _clinic_day()
        ClinicClosure.objects.create(closed_date=day, reason="Holiday")
        patient_book = self._book(self.patient, day)
        self.assertEqual(patient_book.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("closed", str(patient_book.data).lower())

        staff_book = self._book(self.receptionist, day)
        self.assertEqual(staff_book.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(self.patient)
        waiting = self.client.post(
            "/api/appointments/waiting-list/",
            {
                "preferred_date": day.isoformat(),
                "preferred_start_time": "09:00",
                "procedure_ids": [self.procedure.id],
            },
            format="json",
        )
        self.assertEqual(waiting.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("preferred_date", waiting.data)

    def test_existing_appointment_stays_on_closed_date(self):
        day = _clinic_day()
        appointment = Appointment.objects.create(
            patient=self.patient,
            appointment_date=day,
            start_time=time(9, 0),
            end_time=time(9, 30),
            status=Appointment.Status.CONFIRMED,
            total_amount=Decimal("500.00"),
        )
        ClinicClosure.objects.create(closed_date=day, reason="Outing")
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CONFIRMED)
        self.client.force_authenticate(self.dentist)
        schedule = self.client.get(f"/api/appointments/staff/schedule/?date={day.isoformat()}")
        ids = [row["id"] for row in schedule.data["appointments"]]
        self.assertIn(appointment.id, ids)

    def test_patient_list_includes_closure_reason(self):
        day = _clinic_day()
        ClinicClosure.objects.create(closed_date=day, reason="Birthday")
        self.client.force_authenticate(self.patient)
        response = self.client.get(
            "/api/appointments/closures/",
            {"from": day.isoformat(), "to": day.isoformat()},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data[0]["reason"], "Birthday")

    def test_hold_timer_skips_a_closed_weekday(self):
        saturday = date(2026, 11, 14)
        monday = date(2026, 11, 16)
        tuesday = date(2026, 11, 17)
        ClinicClosure.objects.create(closed_date=monday, reason="Holiday")
        start = timezone.make_aware(datetime.combine(saturday, time(17, 0)))
        end = add_clinic_open_hours(start, 4)
        expected = timezone.make_aware(datetime.combine(tuesday, time(12, 0)))
        self.assertEqual(end, expected)
