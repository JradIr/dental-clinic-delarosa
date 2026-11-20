from datetime import date
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import SUNDAY_SKIP_REASON, activate_braces_monthly_schedule
from appointments.models import (
    Appointment,
    AppointmentChangeRequest,
    BracesPlan,
    BracesPlanVisit,
    Procedure,
)
from appointments.services import generate_time_slots
from notifications.models import Notification
from users.models import PatientProfile, Role, User, UserRole


def _next_clinic_day():
    today = timezone.localdate()
    year = today.year
    month = today.month
    candidate = date(year, month, 4)
    while candidate <= today or candidate.weekday() == 6:
        month += 1
        if month == 13:
            month = 1
            year += 1
        candidate = date(year, month, 4)
    return candidate


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class CancelEntireBracesPlanTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="plan-cancel-patient@test.com",
            password="TestPass123!",
            first_name="Bra",
            last_name="Ces",
            phone="09170002222",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])

        cls.admin = User.objects.create_superuser(
            email="plan-cancel-admin@test.com",
            password="TestPass123!",
            first_name="Ada",
            last_name="Min",
        )
        UserRole.objects.get_or_create(
            user=cls.admin,
            role=Role.objects.get(slug=Role.ADMIN),
        )

        cls.receptionist = User.objects.create_user(
            email="plan-cancel-recep@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )

        cls.dentist = User.objects.create_user(
            email="plan-cancel-dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
        )
        UserRole.objects.create(user=cls.dentist, role=Role.objects.get(slug=Role.DENTIST))
        cls.braces = Procedure.objects.get(slug="braces-orthodontics")

    def _activate_plan(self):
        appt_date = _next_clinic_day()
        slots = generate_time_slots(appt_date, self.braces.duration_minutes)
        self.client.force_authenticate(user=self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": appt_date.isoformat(),
                "start_time": slots[0]["start_time"],
                "procedure_ids": [self.braces.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        first = Appointment.objects.get(pk=response.data["id"])
        first.status = Appointment.Status.CONFIRMED
        first.save(update_fields=["status", "updated_at"])
        plan = activate_braces_monthly_schedule(first)
        self.assertIsNotNone(plan)
        return first, plan

    def test_admin_cancels_remaining_visits_on_an_existing_plan(self):
        first, plan = self._activate_plan()
        visit_count_before = plan.visits.count()
        sunday_ids = list(
            plan.visits.filter(skip_reason=SUNDAY_SKIP_REASON).values_list("id", flat=True)
        )
        monthly = (
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            )
            .order_by("appointment_date")
            .first()
        )
        monthly.status = Appointment.Status.COMPLETED
        monthly.save(update_fields=["status", "updated_at"])
        self.client.force_authenticate(user=self.patient)
        requested = self.client.post(
            f"/api/appointments/{first.id}/change-request/",
            {"request_type": "cancel", "reason": "Family event"},
            format="json",
        )
        self.assertEqual(requested.status_code, status.HTTP_201_CREATED, requested.data)

        self.client.force_authenticate(user=self.admin)
        with patch("notifications.services._try_send_email"), patch(
            "notifications.services._try_send_sms"
        ):
            response = self.client.post(
                f"/api/appointments/staff/braces-plans/{plan.id}/cancel/",
                {"reason": "Moving overseas"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        plan = BracesPlan.objects.get(pk=plan.pk)
        self.assertEqual(plan.visits.count(), visit_count_before)
        first.refresh_from_db()
        monthly.refresh_from_db()
        self.assertEqual(first.status, Appointment.Status.CANCELLED)
        self.assertEqual(first.cancellation_fee, Decimal("0"))
        self.assertEqual(first.cancellation_details, "Moving overseas")
        self.assertEqual(monthly.status, Appointment.Status.COMPLETED)
        self.assertEqual(
            AppointmentChangeRequest.objects.get(appointment=first).status,
            AppointmentChangeRequest.Status.CONFIRMED,
        )
        remaining_active = Appointment.objects.filter(
            patient=self.patient,
            series_role__in=("braces_first", "braces_monthly"),
            status__in=Appointment.ACTIVE_STATUSES,
        )
        self.assertFalse(remaining_active.exists())
        for visit in BracesPlanVisit.objects.filter(pk__in=sunday_ids):
            self.assertEqual(visit.status, BracesPlanVisit.Status.SKIPPED)
            self.assertEqual(visit.skip_reason, SUNDAY_SKIP_REASON)
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                title="Braces plan cancelled",
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                notification_type=Notification.Type.APPOINTMENT_CANCELLED,
                appointment=first,
            )
            .exclude(title="Braces plan cancelled")
            .count(),
            0,
        )

    def test_receptionist_and_dentist_cannot_cancel_the_plan(self):
        _, plan = self._activate_plan()
        for user in (self.receptionist, self.dentist, self.patient):
            self.client.force_authenticate(user=user)
            response = self.client.post(
                f"/api/appointments/staff/braces-plans/{plan.id}/cancel/",
                {"reason": "Moving overseas"},
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN, user.email)
        self.assertTrue(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            ).exists()
        )

    def test_reason_is_required(self):
        _, plan = self._activate_plan()
        self.client.force_authenticate(user=self.admin)
        response = self.client.post(
            f"/api/appointments/staff/braces-plans/{plan.id}/cancel/",
            {"reason": "  "},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reason", str(response.data).lower())
