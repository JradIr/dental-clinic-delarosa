from datetime import date, time, timedelta
from decimal import Decimal

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import (
    BRACES_ALONE_MESSAGE,
    ORDINARY_PROCEDURE_LIMIT_MESSAGE,
    SERIES_MONTHLY,
)
from appointments.models import Appointment, Procedure, ProcedurePackage
from billing.models import BillingRecord
from users.models import PatientProfile, Role, User, UserRole


def _complete_booking_profile(user):
    User.objects.filter(pk=user.pk).update(phone="09171234567")
    user.phone = "09171234567"
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    profile.date_of_birth = date(1995, 5, 15)
    profile.save(update_fields=["date_of_birth"])
    return user


def _future_clinic_day(days=10):
    day = timezone.localdate() + timedelta(days=days)
    while day.weekday() == 6:
        day += timedelta(days=1)
    return day


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class BookingProcedureLimitTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="limit-patient@test.com",
            password="TestPass123!",
            first_name="Lim",
            last_name="It",
            email_verified_at=timezone.now(),
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(cls.patient)

        cls.receptionist = User.objects.create_user(
            email="limit-recep@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )

        ordinary = list(
            Procedure.objects.filter(is_active=True)
            .exclude(slug="braces-orthodontics")
            .order_by("id")[:4]
        )
        while len(ordinary) < 4:
            ordinary.append(
                Procedure.objects.create(
                    name=f"Limit extra {len(ordinary)}",
                    slug=f"limit-extra-{len(ordinary)}",
                    duration_minutes=60,
                    price=Decimal("400.00"),
                    is_active=True,
                )
            )
        cls.ordinary = ordinary
        cls.braces = Procedure.objects.get(slug="braces-orthodontics")
        cls.cleaning = Procedure.objects.get(slug="cleaning")
        cls.consultation = Procedure.objects.get(slug="consultation")
        cls.day = _future_clinic_day()

        cls.ordinary_package = ProcedurePackage.objects.create(
            name="Cleaning and Consultation",
            slug="test-cleaning-consultation-pack",
            package_price=Decimal("1200.00"),
            is_active=True,
        )
        cls.ordinary_package.procedures.set([cls.cleaning, cls.consultation])

        cls.braces_mix_package = ProcedurePackage.objects.create(
            name="Braces with Cleaning",
            slug="test-braces-cleaning-pack",
            package_price=Decimal("5000.00"),
            is_active=True,
        )
        cls.braces_mix_package.procedures.set([cls.braces, cls.cleaning])

    def test_fourth_ordinary_procedure_is_rejected(self):
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "procedure_ids": [proc.id for proc in self.ordinary[:4]],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(ORDINARY_PROCEDURE_LIMIT_MESSAGE, str(response.data))
        self.assertFalse(
            Appointment.objects.filter(patient=self.patient, appointment_date=self.day).exists()
        )

    def test_braces_cannot_be_combined_with_another_procedure(self):
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "procedure_ids": [self.braces.id, self.ordinary[0].id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(BRACES_ALONE_MESSAGE, str(response.data))
        self.assertFalse(
            Appointment.objects.filter(patient=self.patient, appointment_date=self.day).exists()
        )

    def test_ordinary_two_procedure_package_books_at_package_price(self):
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "package_id": self.ordinary_package.id,
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        appointment = Appointment.objects.get(pk=response.data["id"])
        self.assertEqual(appointment.total_amount, Decimal("1200.00"))
        self.assertCountEqual(
            list(appointment.procedures.values_list("id", flat=True)),
            [self.cleaning.id, self.consultation.id],
        )
        billing = BillingRecord.objects.get(appointment=appointment)
        self.assertEqual(billing.total_amount, Decimal("1200.00"))

    def test_package_cannot_combine_braces_with_another_procedure(self):
        self.client.force_authenticate(self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "package_id": self.braces_mix_package.id,
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(BRACES_ALONE_MESSAGE, str(response.data))
        self.assertFalse(
            Appointment.objects.filter(patient=self.patient, appointment_date=self.day).exists()
        )

    def test_receptionist_cannot_save_a_fourth_procedure(self):
        self.client.force_authenticate(self.receptionist)
        response = self.client.post(
            "/api/appointments/staff/",
            {
                "patient_id": self.patient.id,
                "appointment_date": self.day.isoformat(),
                "start_time": "09:00",
                "procedure_ids": [proc.id for proc in self.ordinary[:4]],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(ORDINARY_PROCEDURE_LIMIT_MESSAGE, str(response.data))


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PatientActiveListTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="active-list-patient@test.com",
            password="TestPass123!",
            first_name="Act",
            last_name="Ive",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        cls.cleaning = Procedure.objects.get(slug="cleaning")

    def test_active_list_returns_unpaid_hold_ahead_of_monthly_braces(self):
        far = timezone.localdate() + timedelta(days=400)
        while far.weekday() == 6:
            far += timedelta(days=1)
        for offset in range(25):
            day = far + timedelta(days=offset * 28)
            while day.weekday() == 6:
                day += timedelta(days=1)
            Appointment.objects.create(
                patient=self.patient,
                appointment_date=day,
                start_time=time(10, 0),
                end_time=time(11, 0),
                status=Appointment.Status.CONFIRMED,
                total_duration_minutes=60,
                total_amount=Decimal("0"),
                series_role=SERIES_MONTHLY,
            )

        soon = _future_clinic_day(3)
        hold = Appointment.objects.create(
            patient=self.patient,
            appointment_date=soon,
            start_time=time(9, 0),
            end_time=time(10, 0),
            status=Appointment.Status.PENCIL_BOOKED,
            total_duration_minutes=60,
            total_amount=Decimal("800.00"),
        )
        hold.procedures.set([self.cleaning])

        self.client.force_authenticate(self.patient)
        response = self.client.get("/api/appointments/?status=active")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data if isinstance(response.data, list) else response.data["results"]
        ids = [row["id"] for row in rows]
        self.assertIn(hold.id, ids)
        self.assertEqual(ids[0], hold.id)
        self.assertTrue(all(row["series_role"] != SERIES_MONTHLY for row in rows))
        self.assertGreaterEqual(len(rows), 1)
