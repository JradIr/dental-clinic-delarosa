from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Procedure
from users.models import PatientProfile, Role, User, UserRole


def _complete_booking_profile(user, phone="09171234567"):
    User.objects.filter(pk=user.pk).update(phone=phone)
    user.phone = phone
    profile, _ = PatientProfile.objects.get_or_create(user=user)
    profile.date_of_birth = date(1995, 5, 15)
    profile.save(update_fields=["date_of_birth"])
    # Avoid stale reverse OneToOne cache on the in-memory user.
    user.__dict__.pop("patient_profile", None)
    return user


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class SecurityHardeningTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="patient@test.com",
            password="TestPass123!",
            first_name="Pat",
            last_name="Ient",
            email_verified_at=timezone.now(),
        )
        user_role = Role.objects.get(slug=Role.USER)
        UserRole.objects.create(user=cls.patient, role=user_role)
        _complete_booking_profile(cls.patient)

        cls.receptionist = User.objects.create_user(
            email="reception@test.com",
            password="TestPass123!",
            first_name="Rec",
            last_name="Eptionist",
        )
        recep_role = Role.objects.get(slug=Role.RECEPTIONIST)
        UserRole.objects.create(user=cls.receptionist, role=recep_role)

        cls.procedure, _ = Procedure.objects.get_or_create(
            slug="security-test-cleaning",
            defaults={
                "name": "Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("500.00"),
            },
        )

        cls.booking_date = timezone.localdate() + timedelta(days=1)
        while cls.booking_date.weekday() == 6:
            cls.booking_date += timedelta(days=1)

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def _book_payload(self, start_time="09:00"):
        return {
            "appointment_date": self.booking_date.isoformat(),
            "start_time": start_time,
            "procedure_ids": [self.procedure.id],
            "booking_type": "pencil",
        }

    def test_receptionist_cannot_create_braces_billing_directly(self):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/billing/staff/",
            {
                "patient_id": self.patient.id,
                "description": "Orthodontic down payment",
                "total_amount": "5000.00",
                "amount_paid": "0",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("approval workflow", response.data["description"][0].lower())

    def test_receptionist_cannot_set_negative_billing_amounts(self):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/billing/staff/",
            {
                "patient_id": self.patient.id,
                "description": "Consultation fee",
                "total_amount": "-100.00",
                "amount_paid": "0",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    @patch("appointments.serializers.assert_slot_available")
    def test_booking_rechecks_slot_under_lock(self, mock_assert):
        self._auth(self.patient)
        response = self.client.post(
            "/api/appointments/",
            self._book_payload(),
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        mock_assert.assert_called_once()

    def test_second_booking_same_slot_rejected(self):
        self._auth(self.patient)
        payload = self._book_payload("10:00")

        first = self.client.post("/api/appointments/", payload, format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        other = User.objects.create_user(
            email="other@test.com",
            password="TestPass123!",
            first_name="Other",
            last_name="Patient",
        )
        UserRole.objects.create(user=other, role=Role.objects.get(slug=Role.USER))
        _complete_booking_profile(other, phone="09179876543")
        self._auth(other)

        second = self.client.post("/api/appointments/", payload, format="json")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)

    @patch("appointments.serializers.assert_slot_available")
    def test_patient_paid_booking_coerced_to_pencil(self, mock_assert):
        from appointments.models import Appointment
        from billing.models import BillingRecord

        self._auth(self.patient)
        payload = self._book_payload()
        payload["booking_type"] = "paid"
        response = self.client.post("/api/appointments/", payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        appt = Appointment.objects.get(pk=response.data["id"])
        self.assertEqual(appt.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(appt.booking_type, Appointment.BookingType.PENCIL)

        billing = BillingRecord.objects.get(appointment=appt)
        self.assertEqual(billing.amount_paid, Decimal("0"))
        mock_assert.assert_called_once()

    @patch("appointments.serializers.assert_slot_available")
    def test_second_pencil_booking_rejected_for_same_patient(self, mock_assert):
        self._auth(self.patient)
        first = self.client.post(
            "/api/appointments/",
            self._book_payload("09:00"),
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            "/api/appointments/",
            self._book_payload("11:00"),
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("pending pencil booking", str(second.data).lower())

    @patch("appointments.serializers.assert_slot_available")
    def test_pencil_cap_allows_booking_after_cancel(self, mock_assert):
        from appointments.models import Appointment

        self._auth(self.patient)
        first = self.client.post(
            "/api/appointments/",
            self._book_payload("09:00"),
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        Appointment.objects.filter(pk=first.data["id"]).update(
            appointment_date=timezone.localdate() + timedelta(days=4)
        )

        cancel = self.client.post(
            f"/api/appointments/{first.data['id']}/cancel/",
            {"cancellation_reason": "schedule_conflict"},
            format="json",
        )
        self.assertEqual(cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(
            Appointment.objects.get(pk=first.data["id"]).status,
            Appointment.Status.CANCELLED,
        )

        second = self.client.post(
            "/api/appointments/",
            self._book_payload("11:00"),
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)

    @patch("appointments.serializers.assert_slot_available")
    @patch("appointments.serializers.assert_slot_available")
    def test_patient_cannot_reschedule_confirmed_appointment(self, mock_assert):
        from appointments.models import Appointment

        self._auth(self.patient)
        first = self.client.post(
            "/api/appointments/",
            self._book_payload("09:00"),
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        Appointment.objects.filter(pk=first.data["id"]).update(
            status=Appointment.Status.CONFIRMED
        )

        response = self.client.post(
            f"/api/appointments/{first.data['id']}/reschedule/",
            {
                "appointment_date": (self.booking_date + timedelta(days=1)).isoformat(),
                "start_time": "11:00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("contact the clinic", str(response.data).lower())
        appt = Appointment.objects.get(pk=first.data["id"])
        self.assertEqual(appt.appointment_date, self.booking_date)
        self.assertEqual(appt.start_time.strftime("%H:%M"), "09:00")
        mock_assert.assert_not_called()

    @patch("appointments.serializers.assert_slot_available")
    def test_second_booking_allowed_when_confirmed_appointment_exists(self, mock_assert):
        from appointments.models import Appointment

        self._auth(self.patient)
        first = self.client.post(
            "/api/appointments/",
            self._book_payload("09:00"),
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        Appointment.objects.filter(pk=first.data["id"]).update(
            status=Appointment.Status.CONFIRMED
        )

        second = self.client.post(
            "/api/appointments/",
            self._book_payload("11:00"),
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("upcoming appointment", str(second.data).lower())

    @patch("appointments.serializers.assert_slot_available")
    def test_online_booking_requires_phone_and_dob(self, mock_assert):
        incomplete = User.objects.create_user(
            email="incomplete@test.com",
            password="TestPass123!",
            first_name="In",
            last_name="Complete",
        )
        UserRole.objects.create(user=incomplete, role=Role.objects.get(slug=Role.USER))
        self._auth(incomplete)

        response = self.client.post(
            "/api/appointments/",
            self._book_payload("09:00"),
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("phone number", str(response.data).lower())
        self.assertIn("date of birth", str(response.data).lower())
        mock_assert.assert_not_called()

    @patch("appointments.serializers.assert_slot_available")
    def test_staff_can_book_patient_without_phone_dob(self, mock_assert):
        incomplete = User.objects.create_user(
            email="walkin-incomplete@test.com",
            password="TestPass123!",
            first_name="Walk",
            last_name="In",
        )
        UserRole.objects.create(user=incomplete, role=Role.objects.get(slug=Role.USER))
        self._auth(self.receptionist)

        response = self.client.post(
            "/api/appointments/staff/",
            {
                **self._book_payload("14:00"),
                "patient_id": incomplete.id,
                "booking_source": "walk_in",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        mock_assert.assert_called_once()
