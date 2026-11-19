from datetime import date, datetime, timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import activate_braces_monthly_schedule
from appointments.models import Appointment, AppointmentChangeRequest, BracesPlanVisit, Procedure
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


def _next_sunday(after):
    day = after + timedelta(days=1)
    while day.weekday() != 6:
        day += timedelta(days=1)
    return day


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class BracesChangeRequestTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="braces-change-patient@test.com",
            password="TestPass123!",
            first_name="Bra",
            last_name="Ces",
            phone="09170001111",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])

        cls.other = User.objects.create_user(
            email="braces-change-other@test.com",
            password="TestPass123!",
            first_name="Other",
            last_name="Chair",
        )
        UserRole.objects.create(user=cls.other, role=Role.objects.get(slug=Role.USER))

        cls.receptionist = User.objects.create_user(
            email="braces-change-reception@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )
        cls.braces = Procedure.objects.get(slug="braces-orthodontics")
        cls.cleaning = Procedure.objects.get(slug="cleaning")

    def _activate_plan(self):
        appt_date = _next_clinic_day()
        slots = generate_time_slots(appt_date, self.braces.duration_minutes)
        start_label = slots[0]["start_time"]
        self.client.force_authenticate(user=self.patient)
        response = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": appt_date.isoformat(),
                "start_time": start_label,
                "procedure_ids": [self.braces.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        first = Appointment.objects.get(pk=response.data["id"])
        activate_braces_monthly_schedule(first)
        monthly = (
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            )
            .order_by("appointment_date")
            .first()
        )
        self.assertIsNotNone(monthly)
        return first, monthly, start_label

    def test_cancel_request_keeps_the_visit_booked(self):
        first, monthly, _ = self._activate_plan()
        other_ids = set(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            ).exclude(pk=monthly.pk).values_list("id", flat=True)
        )
        booked_before = Appointment.objects.filter(
            patient=self.patient,
            series_role="braces_monthly",
            status=Appointment.Status.CONFIRMED,
        ).count()

        response = self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {"request_type": "cancel", "reason": "Family event"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        monthly.refresh_from_db()
        self.assertEqual(monthly.status, Appointment.Status.CONFIRMED)
        self.assertEqual(monthly.appointment_date, monthly.appointment_date)
        self.assertEqual(
            AppointmentChangeRequest.objects.filter(
                appointment=monthly, status=AppointmentChangeRequest.Status.PENDING
            ).count(),
            1,
        )
        self.assertEqual(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            ).count(),
            booked_before,
        )
        self.assertEqual(
            set(
                Appointment.objects.filter(
                    patient=self.patient,
                    series_role="braces_monthly",
                    status=Appointment.Status.CONFIRMED,
                ).exclude(pk=monthly.pk).values_list("id", flat=True)
            ),
            other_ids,
        )
        self.assertTrue(
            Notification.objects.filter(
                notification_type=Notification.Type.APPOINTMENT_CHANGE_REQUESTED,
                appointment=monthly,
            ).exists()
        )
        first.refresh_from_db()
        self.assertEqual(first.status, Appointment.Status.PENCIL_BOOKED)

        second = self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {"request_type": "reschedule", "reason": "Again"},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reschedule_request_rejects_sunday_and_does_not_move(self):
        _, monthly, _ = self._activate_plan()
        original_date = monthly.appointment_date
        original_time = monthly.start_time
        sunday = _next_sunday(original_date)
        response = self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {
                "request_type": "reschedule",
                "reason": "Need Sunday",
                "requested_date": sunday.isoformat(),
                "requested_start_time": monthly.start_time.strftime("%H:%M"),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, response.data)
        monthly.refresh_from_db()
        self.assertEqual(monthly.appointment_date, original_date)
        self.assertEqual(monthly.start_time, original_time)
        self.assertFalse(
            AppointmentChangeRequest.objects.filter(appointment=monthly).exists()
        )

    def test_staff_confirm_cancel_affects_only_that_visit(self):
        _, monthly, _ = self._activate_plan()
        others = list(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                status=Appointment.Status.CONFIRMED,
            ).exclude(pk=monthly.pk)
        )
        self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {"request_type": "cancel", "reason": "Out of town"},
            format="json",
        )
        self.client.force_authenticate(user=self.receptionist)
        confirm = self.client.post(
            f"/api/appointments/staff/{monthly.id}/change-request/confirm/"
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK, confirm.data)
        monthly.refresh_from_db()
        self.assertEqual(monthly.status, Appointment.Status.CANCELLED)
        visit = BracesPlanVisit.objects.get(appointment=monthly)
        self.assertEqual(visit.status, BracesPlanVisit.Status.SKIPPED)
        for other in others:
            other.refresh_from_db()
            self.assertEqual(other.status, Appointment.Status.CONFIRMED)

    def test_staff_confirm_reschedule_moves_only_that_visit(self):
        _, monthly, start_label = self._activate_plan()
        original_date = monthly.appointment_date
        new_date = original_date + timedelta(days=1)
        while new_date.weekday() == 6:
            new_date += timedelta(days=1)
        slots = generate_time_slots(new_date, monthly.total_duration_minutes)
        self.assertTrue(slots)
        new_start = slots[0]["start_time"]
        self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {
                "request_type": "reschedule",
                "reason": "Work conflict",
                "requested_date": new_date.isoformat(),
                "requested_start_time": new_start,
            },
            format="json",
        )
        monthly.refresh_from_db()
        self.assertEqual(monthly.appointment_date, original_date)

        self.client.force_authenticate(user=self.receptionist)
        confirm = self.client.post(
            f"/api/appointments/staff/{monthly.id}/change-request/confirm/"
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK, confirm.data)
        monthly.refresh_from_db()
        self.assertEqual(monthly.appointment_date, new_date)
        self.assertEqual(monthly.start_time, datetime.strptime(new_start, "%H:%M").time())
        visit = BracesPlanVisit.objects.get(appointment=monthly)
        self.assertEqual(visit.visit_date, new_date)
        self.assertEqual(visit.status, BracesPlanVisit.Status.BOOKED)

    def test_staff_decline_keeps_the_original_visit_and_notifies(self):
        _, monthly, _ = self._activate_plan()
        original_date = monthly.appointment_date
        self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {"request_type": "cancel", "reason": "Changed mind"},
            format="json",
        )
        self.client.force_authenticate(user=self.receptionist)
        decline = self.client.post(
            f"/api/appointments/staff/{monthly.id}/change-request/decline/"
        )
        self.assertEqual(decline.status_code, status.HTTP_200_OK, decline.data)
        monthly.refresh_from_db()
        self.assertEqual(monthly.status, Appointment.Status.CONFIRMED)
        self.assertEqual(monthly.appointment_date, original_date)
        self.assertTrue(
            Notification.objects.filter(
                user=self.patient,
                notification_type=Notification.Type.APPOINTMENT_CHANGE_DECLINED,
                appointment=monthly,
            ).exists()
        )

    def test_staff_list_puts_open_change_request_first(self):
        _, monthly, _ = self._activate_plan()
        later_count = Appointment.objects.filter(
            patient=self.patient,
            series_role="braces_monthly",
            status=Appointment.Status.CONFIRMED,
            appointment_date__gt=monthly.appointment_date,
        ).count()
        self.assertGreater(later_count, 0)
        self.client.post(
            f"/api/appointments/{monthly.id}/change-request/",
            {"request_type": "cancel", "reason": "Family event"},
            format="json",
        )
        self.client.force_authenticate(user=self.receptionist)
        listing = self.client.get("/api/appointments/staff/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK, listing.data)
        rows = listing.data.get("results", listing.data)
        self.assertEqual(rows[0]["id"], monthly.id)
        self.assertEqual(rows[0]["pending_change_request"]["request_type"], "cancel")
        self.assertEqual(rows[0]["pending_change_request"]["reason"], "Family event")

        filtered = self.client.get(
            "/api/appointments/staff/",
            {"status": "change_request"},
        )
        self.assertEqual(filtered.status_code, status.HTTP_200_OK, filtered.data)
        filtered_rows = filtered.data.get("results", filtered.data)
        self.assertEqual([row["id"] for row in filtered_rows], [monthly.id])
        self.assertTrue(all(row.get("pending_change_request") for row in filtered_rows))

    def test_unpaid_booking_still_cancels_immediately(self):
        day = _next_clinic_day()
        slots = generate_time_slots(day, self.cleaning.duration_minutes)
        self.client.force_authenticate(user=self.patient)
        created = self.client.post(
            "/api/appointments/",
            {
                "appointment_date": day.isoformat(),
                "start_time": slots[0]["start_time"],
                "procedure_ids": [self.cleaning.id],
                "booking_type": "pencil",
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.data)
        appt_id = created.data["id"]
        cancelled = self.client.post(
            f"/api/appointments/{appt_id}/cancel/",
            {
                "cancellation_reason": "schedule_conflict",
                "cancellation_details": "",
            },
            format="json",
        )
        self.assertEqual(cancelled.status_code, status.HTTP_200_OK, cancelled.data)
        self.assertEqual(
            Appointment.objects.get(pk=appt_id).status,
            Appointment.Status.CANCELLED,
        )
        self.assertFalse(
            AppointmentChangeRequest.objects.filter(appointment_id=appt_id).exists()
        )
