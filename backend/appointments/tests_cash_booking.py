from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure
from appointments.services import generate_time_slots
from billing.models import BillingRecord
from notifications.models import Notification
from users.models import PatientProfile, Role, User, UserRole


def _clinic_day(days_ahead=3):
    candidate = timezone.localdate() + timedelta(days=days_ahead)
    while candidate.weekday() == 6:
        candidate += timedelta(days=1)
    return candidate


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class CashPencilBookingTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="cash-patient@test.com",
            password="TestPass123!",
            first_name="Cash",
            last_name="Patient",
            phone="09171234567",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])

        cls.receptionist = User.objects.create_user(
            email="cash-reception@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )

        cls.dentist = User.objects.create_user(
            email="cash-dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
        )
        UserRole.objects.create(user=cls.dentist, role=Role.objects.get(slug=Role.DENTIST))

        cls.procedure = Procedure.objects.filter(is_active=True).exclude(
            slug="braces-orthodontics"
        ).first()

    def _book(self, *, payment_method="gcash", booking_type="pencil", user=None):
        appt_date = _clinic_day()
        slots = generate_time_slots(appt_date, self.procedure.duration_minutes)
        self.assertTrue(slots)
        self.client.force_authenticate(user=user or self.patient)
        with patch("notifications.services._try_send_email"):
            response = self.client.post(
                "/api/appointments/",
                {
                    "appointment_date": appt_date.isoformat(),
                    "start_time": slots[0]["start_time"],
                    "procedure_ids": [self.procedure.id],
                    "booking_type": booking_type,
                    "payment_method": payment_method,
                    "dentist_id": self.dentist.id,
                },
                format="json",
            )
        return response

    def test_patient_cash_at_booking_is_still_an_unpaid_hold(self):
        response = self._book(payment_method="cash")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["status"], Appointment.Status.PENCIL_BOOKED)
        self.assertFalse(response.data["cash_awaiting_confirmation"])
        self.assertIsNotNone(response.data["pencil_expires_at"])

        appointment = Appointment.objects.get(pk=response.data["id"])
        billing = BillingRecord.objects.get(appointment=appointment)
        self.assertEqual(appointment.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(billing.payment_method, "")
        self.assertEqual(billing.amount_paid, Decimal("0"))
        self.assertFalse(
            Notification.objects.filter(
                notification_type=Notification.Type.CASH_BOOKING,
                appointment=appointment,
            ).exists()
        )

    def test_gcash_booking_still_waits_for_verification(self):
        response = self._book(payment_method="gcash")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        appointment = Appointment.objects.get(pk=response.data["id"])
        billing = BillingRecord.objects.get(appointment=appointment)
        self.assertEqual(appointment.status, Appointment.Status.PENCIL_BOOKED)
        self.assertIsNotNone(appointment.pencil_expires_at)
        self.assertEqual(billing.payment_method, "")
        self.assertEqual(billing.amount_paid, Decimal("0"))
        self.assertFalse(
            Notification.objects.filter(
                notification_type=Notification.Type.CASH_BOOKING,
                appointment=appointment,
            ).exists()
        )
        for user in (self.patient, self.receptionist, self.dentist):
            self.assertEqual(
                Notification.objects.filter(
                    user=user,
                    notification_type=Notification.Type.GCASH_BOOKING,
                    appointment=appointment,
                ).count(),
                1,
                msg=user.email,
            )

    def test_staff_paid_booking_is_not_confirmed_immediately(self):
        self.client.force_authenticate(user=self.receptionist)
        appt_date = _clinic_day(days_ahead=4)
        slots = generate_time_slots(appt_date, self.procedure.duration_minutes)
        with patch("notifications.services._try_send_email"):
            response = self.client.post(
                "/api/appointments/staff/",
                {
                    "patient_id": self.patient.id,
                    "appointment_date": appt_date.isoformat(),
                    "start_time": slots[0]["start_time"],
                    "procedure_ids": [self.procedure.id],
                    "booking_type": "paid",
                    "booking_source": "walk_in",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["status"], Appointment.Status.PENCIL_BOOKED)
        billing = BillingRecord.objects.get(appointment_id=response.data["id"])
        self.assertEqual(billing.payment_method, BillingRecord.PaymentMethod.CASH)
        self.assertEqual(billing.amount_paid, Decimal("0"))
        self.assertIsNone(
            Appointment.objects.get(pk=response.data["id"]).pencil_expires_at
        )

    def test_receptionist_and_dentist_can_confirm_cash(self):
        created = self._book()
        appointment_id = created.data["id"]
        billing = BillingRecord.objects.get(appointment_id=appointment_id)
        self.client.force_authenticate(user=self.patient)
        with patch("notifications.services._try_send_sms") as pay_sms:
            committed = self.client.post(f"/api/billing/{billing.id}/pay-at-clinic/")
        self.assertEqual(committed.status_code, status.HTTP_200_OK, committed.data)
        pay_sms.assert_not_called()
        appointment = Appointment.objects.get(pk=appointment_id)
        self.assertIsNotNone(appointment.pencil_expires_at)
        self.assertEqual(
            BillingRecord.objects.get(pk=billing.id).payment_method,
            BillingRecord.PaymentMethod.CASH,
        )

        denied = self.client.post(f"/api/appointments/staff/{appointment_id}/confirm-cash/")
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            Appointment.objects.get(pk=appointment_id).status,
            Appointment.Status.PENCIL_BOOKED,
        )

        self.client.force_authenticate(user=self.dentist)
        with patch("notifications.services._try_send_email"), patch(
            "notifications.services._try_send_sms"
        ) as confirm_sms:
            confirmed = self.client.post(
                f"/api/appointments/staff/{appointment_id}/confirm-cash/"
            )
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK, confirmed.data)
        appointment = Appointment.objects.get(pk=appointment_id)
        billing = BillingRecord.objects.get(appointment=appointment)
        self.assertEqual(appointment.status, Appointment.Status.CONFIRMED)
        self.assertEqual(billing.payment_method, BillingRecord.PaymentMethod.CASH)
        self.assertEqual(billing.amount_paid, billing.total_amount)
        self.assertFalse(confirmed.data["cash_awaiting_confirmation"])
        for user in (self.patient, self.receptionist, self.dentist):
            self.assertEqual(
                Notification.objects.filter(
                    user=user,
                    notification_type=Notification.Type.CASH_CONFIRMED,
                    appointment=appointment,
                ).count(),
                1,
                msg=user.email,
            )
        self.assertFalse(
            Notification.objects.filter(
                appointment=appointment,
                notification_type=Notification.Type.APPOINTMENT_CONFIRMED,
            ).exists()
        )
        from notifications.services import _appointment_confirmed_sms

        confirm_sms.assert_called_once_with(
            self.patient.phone,
            _appointment_confirmed_sms(appointment),
        )

    def test_patient_can_cancel_inside_24_hours_without_late_fee(self):
        soon = timezone.localtime() + timedelta(hours=20)
        appointment = Appointment.objects.create(
            patient=self.patient,
            dentist=self.dentist,
            appointment_date=soon.date(),
            start_time=soon.time().replace(second=0, microsecond=0),
            end_time=(soon + timedelta(hours=1)).time().replace(second=0, microsecond=0),
            status=Appointment.Status.PENCIL_BOOKED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
        )
        self.client.force_authenticate(user=self.patient)
        with patch("notifications.services._try_send_email"):
            response = self.client.post(
                f"/api/appointments/{appointment.id}/cancel/",
                {"cancellation_reason": "schedule_conflict"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)
        self.assertEqual(appointment.cancellation_fee, Decimal("0"))
        self.assertFalse(
            Notification.objects.filter(
                notification_type=Notification.Type.CANCELLATION_REJECTED,
                appointment=appointment,
            ).exists()
        )

    def test_patient_can_cancel_when_visit_is_at_least_24_hours_away(self):
        later = timezone.localtime() + timedelta(hours=30)
        appointment = Appointment.objects.create(
            patient=self.patient,
            appointment_date=later.date(),
            start_time=later.time().replace(second=0, microsecond=0),
            end_time=(later + timedelta(hours=1)).time().replace(second=0, microsecond=0),
            status=Appointment.Status.PENCIL_BOOKED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
        )
        self.client.force_authenticate(user=self.patient)
        with patch("notifications.services._try_send_email"):
            response = self.client.post(
                f"/api/appointments/{appointment.id}/cancel/",
                {"cancellation_reason": "schedule_conflict"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)
        self.assertFalse(
            Notification.objects.filter(
                notification_type=Notification.Type.CANCELLATION_REJECTED,
                appointment=appointment,
            ).exists()
        )

    def test_reminder_writes_patient_bell_when_email_fails(self):
        from notifications.services import notify_appointment_reminder

        later = timezone.localtime() + timedelta(days=1)
        appointment = Appointment.objects.create(
            patient=self.patient,
            dentist=self.dentist,
            appointment_date=later.date(),
            start_time=later.time().replace(second=0, microsecond=0),
            end_time=(later + timedelta(hours=1)).time().replace(second=0, microsecond=0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
        )
        with patch(
            "notifications.services.send_clinic_email",
            return_value=(False, "resend down"),
        ), patch("notifications.services._try_send_sms"):
            self.assertTrue(notify_appointment_reminder(appointment))
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                appointment=appointment,
                notification_type=Notification.Type.APPOINTMENT_REMINDER,
            ).count(),
            1,
        )
        self.assertFalse(
            Notification.objects.filter(
                user=self.receptionist,
                appointment=appointment,
                notification_type=Notification.Type.APPOINTMENT_REMINDER,
            ).exists()
        )
