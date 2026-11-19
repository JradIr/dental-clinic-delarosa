from datetime import time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure, WaitingListEntry
from appointments.services import (
    WAITING_LIST_SLOT_FULL_MESSAGE,
    release_expired_unpaid_holds,
)
from billing.models import BillingRecord
from notifications.models import Notification
from notifications.services import notify_waiting_list_for_freed_slot
from users.models import Role, User, UserRole


def _clinic_day(days_ahead=3):
    candidate = timezone.localdate() + timedelta(days=days_ahead)
    while candidate.weekday() == 6:
        candidate += timedelta(days=1)
    return candidate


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
        self.other_patient = User.objects.create_user(
            email="wait-other@test.com",
            password="TestPass123!",
            first_name="Other",
            last_name="Waiter",
        )
        UserRole.objects.create(
            user=self.other_patient,
            role=Role.objects.get(slug=Role.USER),
        )
        self.cleaning, _ = Procedure.objects.get_or_create(
            slug="wait-list-cleaning",
            defaults={
                "name": "Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("500.00"),
                "is_active": True,
            },
        )
        self.braces, _ = Procedure.objects.get_or_create(
            slug="wait-list-braces",
            defaults={
                "name": "Braces/Orthodontics",
                "category": "major",
                "duration_minutes": 60,
                "price": Decimal("5000.00"),
                "is_active": True,
            },
        )
        self.client.force_authenticate(self.patient)
        self.preferred_date = _clinic_day()
        self.user_role = Role.objects.get(slug=Role.USER)

    def _patient(self, email):
        user = User.objects.create_user(
            email=email,
            password="TestPass123!",
            first_name="Wait",
            last_name=email.split("@")[0],
        )
        UserRole.objects.create(user=user, role=self.user_role)
        return user

    def _join(
        self,
        *,
        preferred_date=None,
        preferred_start_time="09:00",
        procedure_ids=None,
        user=None,
    ):
        if user is not None:
            self.client.force_authenticate(user)
        payload = {
            "preferred_date": (preferred_date or self.preferred_date).isoformat(),
            "preferred_start_time": preferred_start_time,
        }
        if procedure_ids is not None:
            payload["procedure_ids"] = procedure_ids
        return self.client.post(
            "/api/appointments/waiting-list/",
            payload,
            format="json",
        )

    def _hold(
        self,
        patient,
        *,
        procedure=None,
        start=time(9, 0),
        status=Appointment.Status.PENCIL_BOOKED,
    ):
        appointment = Appointment.objects.create(
            patient=patient,
            appointment_date=self.preferred_date,
            start_time=start,
            end_time=time(start.hour, start.minute + 30)
            if start.minute == 0
            else time(10, 0),
            status=status,
            total_duration_minutes=30,
            total_amount=Decimal("500.00"),
        )
        if procedure is not None:
            appointment.procedures.add(procedure)
        return appointment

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
        response = self._join()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        entry = WaitingListEntry.objects.get(patient=self.patient)
        self.assertEqual(entry.preferred_date, self.preferred_date)
        self.assertEqual(entry.preferred_start_time, time(9, 0))
        self.assertEqual(str(response.data["preferred_start_time"]), "09:00:00")
        self.assertEqual(
            Appointment.objects.filter(patient=self.patient).count(),
            0,
        )

    def test_one_active_entry_per_patient(self):
        first = self._join(preferred_start_time="09:00")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        second = self._join(preferred_start_time="10:00")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("leave", str(second.data).lower())
        self.assertEqual(
            WaitingListEntry.objects.filter(patient=self.patient, is_active=True).count(),
            1,
        )

    def test_fourth_patient_at_same_date_and_time_is_refused(self):
        waiters = [
            self.patient,
            self.other_patient,
            self._patient("wait-third@test.com"),
            self._patient("wait-fourth@test.com"),
        ]
        for index, user in enumerate(waiters[:3]):
            joined = self._join(
                preferred_start_time="09:00",
                procedure_ids=[self.cleaning.id],
                user=user,
            )
            self.assertEqual(joined.status_code, status.HTTP_201_CREATED, joined.data)
        fourth = self._join(
            preferred_start_time="09:00",
            procedure_ids=[self.cleaning.id],
            user=waiters[3],
        )
        self.assertEqual(fourth.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(WAITING_LIST_SLOT_FULL_MESSAGE, str(fourth.data))
        self.assertEqual(
            WaitingListEntry.objects.filter(
                preferred_date=self.preferred_date,
                is_active=True,
            ).count(),
            3,
        )
        later = self._join(
            preferred_start_time="10:00",
            procedure_ids=[self.cleaning.id],
            user=waiters[3],
        )
        self.assertEqual(later.status_code, status.HTTP_201_CREATED, later.data)

    def test_rejects_same_procedure_at_the_same_held_time(self):
        self._hold(
            self.patient,
            procedure=self.cleaning,
            start=time(9, 0),
            status=Appointment.Status.PENDING,
        )
        response = self._join(
            preferred_start_time="09:00",
            procedure_ids=[self.cleaning.id],
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("preferred_start_time", response.data)
        self.assertFalse(
            WaitingListEntry.objects.filter(patient=self.patient).exists()
        )

    def test_allows_different_procedure_at_the_same_held_time(self):
        hold = self._hold(
            self.patient,
            procedure=self.cleaning,
            start=time(9, 0),
            status=Appointment.Status.PENCIL_BOOKED,
        )
        response = self._join(
            preferred_start_time="09:00",
            procedure_ids=[self.braces.id],
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        entry = WaitingListEntry.objects.get(patient=self.patient, is_active=True)
        self.assertEqual(entry.preferred_date, self.preferred_date)
        self.assertEqual(entry.preferred_start_time, time(9, 0))
        self.assertEqual(list(entry.procedures.values_list("id", flat=True)), [self.braces.id])
        hold.refresh_from_db()
        self.assertEqual(hold.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(list(hold.procedures.values_list("id", flat=True)), [self.cleaning.id])
        self.assertEqual(
            Appointment.objects.filter(patient=self.patient).count(),
            1,
        )

    def test_slot_open_skips_same_procedure_request_from_releasing_patient(self):
        own = WaitingListEntry.objects.create(
            patient=self.patient,
            preferred_date=self.preferred_date,
            preferred_start_time=time(9, 0),
            is_active=True,
        )
        own.procedures.add(self.cleaning)
        other = WaitingListEntry.objects.create(
            patient=self.other_patient,
            preferred_date=self.preferred_date,
            preferred_start_time=time(9, 0),
            is_active=True,
        )
        other.procedures.add(self.cleaning)
        hold = self._hold(self.patient, procedure=self.cleaning, start=time(9, 0))
        hold.pencil_expires_at = timezone.now() - timedelta(minutes=1)
        hold.save(update_fields=["pencil_expires_at"])
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=hold,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
        )

        with patch("notifications.services._try_send_email"):
            released = release_expired_unpaid_holds(patient=self.patient)

        self.assertEqual(len(released), 1)
        self.assertFalse(
            Notification.objects.filter(
                user=self.patient,
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).exists()
        )
        self.assertEqual(
            Notification.objects.filter(
                user=self.other_patient,
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).count(),
            1,
        )

    def test_does_not_offer_a_slot_for_a_different_procedure(self):
        hold = self._hold(
            self.patient,
            procedure=self.cleaning,
            start=time(9, 0),
            status=Appointment.Status.CONFIRMED,
        )
        joined = self._join(
            preferred_start_time="09:00",
            procedure_ids=[self.braces.id],
        )
        self.assertEqual(joined.status_code, status.HTTP_201_CREATED, joined.data)

        self.client.force_authenticate(self.patient)
        with patch("notifications.services._try_send_email"), patch(
            "notifications.services._try_send_sms"
        ):
            response = self.client.post(
                f"/api/appointments/{hold.id}/cancel/",
                {"cancellation_reason": "schedule_conflict"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        hold.refresh_from_db()
        self.assertEqual(hold.status, Appointment.Status.CANCELLED)
        self.assertFalse(
            Notification.objects.filter(
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).exists()
        )
        entry = WaitingListEntry.objects.get(patient=self.patient, is_active=True)
        self.assertIsNone(entry.suggested_for_date)

    def test_recommends_only_the_first_same_slot_and_procedure_patient(self):
        first = WaitingListEntry.objects.create(
            patient=self.patient,
            preferred_date=self.preferred_date,
            preferred_start_time=time(9, 0),
            is_active=True,
        )
        first.procedures.add(self.cleaning)
        second = WaitingListEntry.objects.create(
            patient=self.other_patient,
            preferred_date=self.preferred_date,
            preferred_start_time=time(9, 0),
            is_active=True,
        )
        second.procedures.add(self.cleaning)
        other_day = _clinic_day(days_ahead=8)
        other_day_entry = WaitingListEntry.objects.create(
            patient=self._patient("wait-other-day@test.com"),
            preferred_date=other_day,
            preferred_start_time=time(9, 0),
            suggested_for_date=other_day,
            is_active=True,
        )
        other_day_entry.procedures.add(self.cleaning)

        with patch("notifications.services._try_send_email") as send_email, patch(
            "notifications.services._try_send_sms"
        ) as send_sms:
            notify_waiting_list_for_freed_slot(
                self.preferred_date,
                [self.cleaning.id],
                start_time=time(9, 0),
            )

        first.refresh_from_db()
        second.refresh_from_db()
        other_day_entry.refresh_from_db()
        self.assertEqual(first.suggested_for_date, self.preferred_date)
        self.assertIsNone(second.suggested_for_date)
        self.assertEqual(other_day_entry.suggested_for_date, other_day)
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).count(),
            1,
        )
        self.assertFalse(
            Notification.objects.filter(
                user=self.other_patient,
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).exists()
        )
        send_email.assert_called_once()
        self.assertEqual(send_email.call_args.args[0], self.patient.email)
        send_sms.assert_called_once()
        self.assertEqual(send_sms.call_args.args[0], self.patient.phone)

        with patch("notifications.services._try_send_email") as send_email_again, patch(
            "notifications.services._try_send_sms"
        ) as send_sms_again:
            notify_waiting_list_for_freed_slot(
                self.preferred_date,
                [self.cleaning.id],
                start_time=time(9, 0),
            )

        first.refresh_from_db()
        second.refresh_from_db()
        other_day_entry.refresh_from_db()
        self.assertEqual(first.suggested_for_date, self.preferred_date)
        self.assertEqual(second.suggested_for_date, self.preferred_date)
        self.assertEqual(other_day_entry.suggested_for_date, other_day)
        send_email_again.assert_called_once()
        self.assertEqual(send_email_again.call_args.args[0], self.other_patient.email)
        send_sms_again.assert_called_once()
        self.assertEqual(
            Notification.objects.filter(
                user=self.other_patient,
                notification_type=Notification.Type.WAITING_LIST_SLOT,
            ).count(),
            1,
        )
