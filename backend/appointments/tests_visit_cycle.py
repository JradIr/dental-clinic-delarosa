from datetime import date, time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure
from billing.models import BillingRecord
from notifications.models import Notification
from users.models import Role, User, UserRole


def _next_monday():
    today = timezone.localdate()
    return today + timedelta(days=(7 - today.weekday()) % 7 or 7)


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PatientVisitCycleTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.receptionist = User.objects.create_user(
            email="cycle-reception@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )
        cls.dentist = User.objects.create_user(
            email="cycle-dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
            is_staff=True,
        )
        UserRole.objects.create(
            user=cls.dentist,
            role=Role.objects.get(slug=Role.DENTIST),
        )

    def _auth(self, email):
        response = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def _register_patient(self, email):
        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            created = self.client.post(
                "/api/users/register/",
                {
                    "email": email,
                    "first_name": "Cycle",
                    "last_name": "Patient",
                    "phone": "09171234567",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                    "date_of_birth": "2000-01-15",
                },
                format="json",
            )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.data)
        confirmed = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": email, "code": "123456"},
            format="json",
        )
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK, confirmed.data)
        return User.objects.get(email=email)

    def _book(self, procedure, visit_date):
        with patch("notifications.services._try_send_email"):
            response = self.client.post(
                "/api/appointments/",
                {
                    "appointment_date": visit_date.isoformat(),
                    "start_time": "09:00",
                    "procedure_ids": [procedure.id],
                    "booking_type": "pencil",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        return response.data

    def _bill_for(self, appointment_id):
        listed = self.client.get("/api/billing/")
        self.assertEqual(listed.status_code, status.HTTP_200_OK, listed.data)
        rows = listed.data["results"] if isinstance(listed.data, dict) else listed.data
        return next(row for row in rows if row["appointment"] == appointment_id)

    def test_consultation_reaches_a_completed_visit(self):
        patient = self._register_patient("cycle-patient@test.com")
        consultation = Procedure.objects.get(slug="consultation")
        self.assertEqual(consultation.duration_minutes, 60)
        visit_date = _next_monday()

        self._auth(patient.email)
        booked = self._book(consultation, visit_date)
        self.assertEqual(booked["status"], Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(booked["total_duration_minutes"], 60)
        self.assertEqual(booked["end_time"], "10:00:00")

        bill = self._bill_for(booked["id"])
        paid_choice = self.client.post(f"/api/billing/{bill['id']}/pay-at-clinic/")
        self.assertEqual(paid_choice.status_code, status.HTTP_200_OK, paid_choice.data)
        appointment = Appointment.objects.get(pk=booked["id"])
        self.assertEqual(appointment.status, Appointment.Status.PENCIL_BOOKED)

        self._auth(self.receptionist.email)
        with patch("notifications.services._try_send_email"):
            confirmed = self.client.patch(
                f"/api/billing/staff/{bill['id']}/",
                {
                    "amount_paid": str(bill["total_amount"]),
                    "payment_method": "cash",
                },
                format="json",
            )
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK, confirmed.data)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CONFIRMED)
        self.assertTrue(
            Notification.objects.filter(
                user=patient,
                notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
                appointment=appointment,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=self.receptionist,
                notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
                appointment=appointment,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=patient,
                notification_type=Notification.Type.PAYMENT_APPROVED,
                appointment=appointment,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=self.receptionist,
                notification_type=Notification.Type.PAYMENT_APPROVED,
                appointment=appointment,
            ).exists()
        )

        self._auth(self.dentist.email)
        chart = self.client.patch(
            f"/api/patients/{patient.id}/dental-chart/",
            {"tooth_markings": {"11": "D"}},
            format="json",
        )
        self.assertEqual(chart.status_code, status.HTTP_200_OK, chart.data)
        self.assertEqual(chart.data["tooth_markings"]["11"], "D")

        appointment.appointment_date = timezone.localdate() - timedelta(days=1)
        appointment.start_time = time(9, 0)
        appointment.end_time = time(10, 0)
        appointment.save(update_fields=["appointment_date", "start_time", "end_time"])
        completed = self.client.patch(
            f"/api/appointments/staff/{appointment.id}/",
            {"status": "completed"},
            format="json",
        )
        self.assertEqual(completed.status_code, status.HTTP_200_OK, completed.data)
        self.assertEqual(completed.data["status"], Appointment.Status.COMPLETED)

    def test_braces_books_three_years_and_charges_the_initial_payment(self):
        patient = self._register_patient("cycle-braces@test.com")
        braces = Procedure.objects.get(slug="braces-orthodontics")
        self.assertEqual(braces.duration_minutes, 180)
        self.assertEqual(braces.price, Decimal("50000.00"))
        visit_date = _next_monday()

        self._auth(patient.email)
        booked = self._book(braces, visit_date)
        self.assertEqual(booked["status"], Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(booked["total_duration_minutes"], 180)
        self.assertEqual(booked["end_time"], "12:00:00")

        visits = Appointment.objects.filter(patient=patient, procedures=braces)
        self.assertEqual(visits.count(), 37)
        self.assertEqual(
            visits.order_by("appointment_date").last().appointment_date,
            date(visit_date.year + 3, visit_date.month, visit_date.day),
        )
        bill = self._bill_for(booked["id"])
        self.assertEqual(Decimal(bill["total_amount"]), Decimal("5000.00"))
        self.assertEqual(
            BillingRecord.objects.filter(patient=patient).count(),
            1,
        )
        self.assertTrue(
            Notification.objects.filter(
                user=patient,
                title="Braces visits booked",
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=self.receptionist,
                title="Braces visits booked",
            ).exists()
        )

        paid_choice = self.client.post(f"/api/billing/{bill['id']}/pay-at-clinic/")
        self.assertEqual(paid_choice.status_code, status.HTTP_200_OK, paid_choice.data)
        self._auth(self.receptionist.email)
        with patch("notifications.services._try_send_email"):
            confirmed = self.client.patch(
                f"/api/billing/staff/{bill['id']}/",
                {"amount_paid": "5000.00", "payment_method": "cash"},
                format="json",
            )
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK, confirmed.data)
        self.assertTrue(
            Notification.objects.filter(
                user=patient,
                notification_type=Notification.Type.PAYMENT_APPROVED,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                user=self.receptionist,
                notification_type=Notification.Type.PAYMENT_APPROVED,
            ).exists()
        )
