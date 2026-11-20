from datetime import date, datetime, time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import SERIES_FIRST, SERIES_MONTHLY
from appointments.models import Appointment, AppointmentChangeRequest, Procedure, WaitingListEntry
from billing.models import BillingRecord
from users.models import Role, User, UserRole


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class StaffAPITestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="patient@test.com",
            password="TestPass123!",
            first_name="Pat",
            last_name="Ient",
        )
        user_role = Role.objects.get(slug=Role.USER)
        UserRole.objects.create(user=cls.patient, role=user_role)

        cls.receptionist = User.objects.create_user(
            email="reception@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        recep_role = Role.objects.get(slug=Role.RECEPTIONIST)
        UserRole.objects.create(user=cls.receptionist, role=recep_role)

        cls.dentist = User.objects.create_user(
            email="dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
        )
        dentist_role = Role.objects.get(slug=Role.DENTIST)
        UserRole.objects.create(user=cls.dentist, role=dentist_role)

        cls.admin = User.objects.create_user(
            email="admin-staff@test.com",
            password="TestPass123!",
            first_name="Ada",
            last_name="Min",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))

        cls.procedure = Procedure.objects.filter(is_active=True).first()
        if cls.procedure is None:
            cls.procedure = Procedure.objects.create(
                name="Checkup",
                slug="checkup",
                duration_minutes=60,
                price="500.00",
            )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def _future_clinic_date(self, days_ahead=2):
        candidate = timezone.localdate() + timedelta(days=days_ahead)
        while candidate.weekday() == 6:
            candidate += timedelta(days=1)
        return candidate

    def _create_confirmed_appointment(self, appt_date, start, end):
        appt = Appointment.objects.create(
            patient=self.patient,
            appointment_date=appt_date,
            start_time=start,
            end_time=end,
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount="500.00",
        )
        appt.procedures.add(self.procedure)
        return appt

    def test_patient_cannot_access_staff_appointments(self):
        self._auth(self.patient)
        response = self.client.get("/api/appointments/staff/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_receptionist_lists_all_appointments(self):
        tomorrow = timezone.localdate() + timedelta(days=1)
        while tomorrow.weekday() == 6:
            tomorrow += timedelta(days=1)
        Appointment.objects.create(
            patient=self.patient,
            appointment_date=tomorrow,
            start_time=time(10, 0),
            end_time=time(11, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount="500.00",
        )

        self._auth(self.receptionist)
        response = self.client.get("/api/appointments/staff/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(response.data["count"], 1)

    def test_receptionist_daily_schedule(self):
        self._auth(self.receptionist)
        today = timezone.localdate().isoformat()
        response = self.client.get(f"/api/appointments/staff/schedule/?date={today}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["date"], today)

    def test_receptionist_patient_registry(self):
        self._auth(self.receptionist)
        response = self.client.get("/api/patients/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        emails = [row["email"] for row in response.data["results"]]
        self.assertIn("patient@test.com", emails)

    def test_receptionist_can_load_booking_reference_data(self):
        """Staff Book Appointment page uses patient booking reference endpoints."""
        self._auth(self.receptionist)
        tomorrow = self._future_clinic_date()

        clinic_resp = self.client.get("/api/appointments/clinic-info/")
        self.assertEqual(clinic_resp.status_code, status.HTTP_200_OK)
        self.assertIn("pencil_booking_hours", clinic_resp.data)

        proc_resp = self.client.get("/api/appointments/procedures/")
        self.assertEqual(proc_resp.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(proc_resp.data), 1)

        slots_resp = self.client.get(
            f"/api/appointments/slots/compatible/?procedure_ids={self.procedure.id}&date={tomorrow.isoformat()}"
        )
        self.assertEqual(slots_resp.status_code, status.HTTP_200_OK)
        self.assertIn("slots", slots_resp.data)

    def test_receptionist_staff_billing(self):
        BillingRecord.objects.create(
            patient=self.patient,
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0.00"),
        )
        self._auth(self.receptionist)
        response = self.client.get("/api/billing/staff/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(response.data["count"], 1)

    def test_receptionist_staff_waiting_list(self):
        WaitingListEntry.objects.create(patient=self.patient, is_active=True)
        self._auth(self.receptionist)
        response = self.client.get("/api/appointments/waiting-list/staff/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 1)

    def test_receptionist_patches_appointment_status(self):
        tomorrow = timezone.localdate() + timedelta(days=2)
        while tomorrow.weekday() == 6:
            tomorrow += timedelta(days=1)
        appt = Appointment.objects.create(
            patient=self.patient,
            appointment_date=tomorrow,
            start_time=time(14, 0),
            end_time=time(15, 0),
            status=Appointment.Status.PENCIL_BOOKED,
            total_duration_minutes=60,
            total_amount="500.00",
        )
        self._auth(self.receptionist)
        response = self.client.patch(
            f"/api/appointments/staff/{appt.id}/",
            {"status": "confirmed"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.CONFIRMED)

    def test_receptionist_reschedules_confirmed_appointment(self):
        tomorrow = self._future_clinic_date()
        appt = self._create_confirmed_appointment(tomorrow, time(10, 0), time(11, 0))
        new_date = self._future_clinic_date(days_ahead=4)

        self._auth(self.receptionist)
        slots_resp = self.client.get(
            "/api/appointments/staff/slots/",
            {"date": new_date.isoformat(), "duration_minutes": 60},
        )
        self.assertEqual(slots_resp.status_code, status.HTTP_200_OK)
        slots = slots_resp.data.get("slots") or []
        self.assertTrue(slots, "Expected at least one staff slot")

        response = self.client.post(
            f"/api/appointments/staff/{appt.id}/reschedule/",
            {
                "appointment_date": new_date.isoformat(),
                "start_time": slots[0]["start_time"],
                "reschedule_reason": "schedule_conflict",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.appointment_date, new_date)
        self.assertEqual(appt.start_time.strftime("%H:%M"), slots[0]["start_time"])
        self.assertEqual(appt.reschedule_reason, "schedule_conflict")
        self.assertEqual(response.data.get("reschedule_reason_label"), "Schedule conflict")

    def test_dentist_reschedules_confirmed_appointment(self):
        tomorrow = self._future_clinic_date()
        appt = self._create_confirmed_appointment(tomorrow, time(11, 0), time(12, 0))
        new_date = self._future_clinic_date(days_ahead=5)

        self._auth(self.dentist)
        slots_resp = self.client.get(
            "/api/appointments/staff/slots/",
            {"date": new_date.isoformat(), "duration_minutes": 60},
        )
        self.assertEqual(slots_resp.status_code, status.HTTP_200_OK)
        slots = slots_resp.data.get("slots") or []
        self.assertTrue(slots)

        response = self.client.post(
            f"/api/appointments/staff/{appt.id}/reschedule/",
            {
                "appointment_date": new_date.isoformat(),
                "start_time": slots[0]["start_time"],
                "reschedule_reason": "health_emergency",
                "reschedule_details": "Fever",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.appointment_date, new_date)
        self.assertEqual(appt.reschedule_reason, "health_emergency")
        self.assertEqual(appt.reschedule_details, "Fever")

    def test_staff_reschedule_requires_reason(self):
        tomorrow = self._future_clinic_date()
        appt = self._create_confirmed_appointment(tomorrow, time(10, 0), time(11, 0))
        new_date = self._future_clinic_date(days_ahead=4)

        self._auth(self.receptionist)
        slots_resp = self.client.get(
            "/api/appointments/staff/slots/",
            {"date": new_date.isoformat(), "duration_minutes": 60},
        )
        slots = slots_resp.data.get("slots") or []
        self.assertTrue(slots)

        response = self.client.post(
            f"/api/appointments/staff/{appt.id}/reschedule/",
            {
                "appointment_date": new_date.isoformat(),
                "start_time": slots[0]["start_time"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reschedule_reason", response.data)
        appt.refresh_from_db()
        self.assertEqual(appt.appointment_date, tomorrow)

    def test_staff_reschedule_other_requires_details(self):
        tomorrow = self._future_clinic_date()
        appt = self._create_confirmed_appointment(tomorrow, time(10, 0), time(11, 0))
        new_date = self._future_clinic_date(days_ahead=4)

        self._auth(self.receptionist)
        slots_resp = self.client.get(
            "/api/appointments/staff/slots/",
            {"date": new_date.isoformat(), "duration_minutes": 60},
        )
        slots = slots_resp.data.get("slots") or []
        self.assertTrue(slots)

        response = self.client.post(
            f"/api/appointments/staff/{appt.id}/reschedule/",
            {
                "appointment_date": new_date.isoformat(),
                "start_time": slots[0]["start_time"],
                "reschedule_reason": "other",
                "reschedule_details": "",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reschedule_details", response.data)
        appt.refresh_from_db()
        self.assertEqual(appt.appointment_date, tomorrow)

    def test_cannot_complete_before_start_time(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(14, 0), time(15, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(10, 0)))

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("complete", str(response.data).lower())

    def test_admin_cannot_complete_or_no_show_before_start_time(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(14, 0), time(15, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(10, 0)))

        self._auth(self.admin)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            get_resp = self.client.get(f"/api/appointments/staff/{appt.id}/")
            self.assertFalse(get_resp.data.get("can_complete"))
            self.assertFalse(get_resp.data.get("can_mark_no_show"))
            completed = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
            no_show = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "no_show"},
                format="json",
            )
        self.assertEqual(completed.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(no_show.status_code, status.HTTP_400_BAD_REQUEST)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.CONFIRMED)

    def test_admin_can_complete_after_end_time(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(11, 0)))

        self._auth(self.admin)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.COMPLETED)

    def test_receptionist_cannot_complete_during_slot(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(10, 30)))

        self._auth(self.receptionist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            get_resp = self.client.get(f"/api/appointments/staff/{appt.id}/")
            self.assertFalse(get_resp.data.get("can_complete"))
            self.assertFalse(get_resp.data.get("can_mark_no_show"))
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
            no_show = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "no_show"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(no_show.status_code, status.HTTP_400_BAD_REQUEST)

    def test_receptionist_can_no_show_during_window(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(11, 0)))

        self._auth(self.receptionist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            get_resp = self.client.get(f"/api/appointments/staff/{appt.id}/")
            self.assertEqual(get_resp.status_code, status.HTTP_200_OK)
            self.assertFalse(get_resp.data.get("can_complete"))
            self.assertTrue(get_resp.data.get("can_mark_no_show"))

            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "no_show"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.NO_SHOW)

    def test_dentist_can_complete_after_grace_same_day(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(16, 0)))

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.COMPLETED)

    def test_dentist_can_complete_on_later_day(self):
        appt_date = timezone.localdate() - timedelta(days=1)
        while appt_date.weekday() == 6:
            appt_date -= timedelta(days=1)
        appt = self._create_confirmed_appointment(appt_date, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(
            datetime.combine(timezone.localdate(), time(9, 0))
        )

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        appt.refresh_from_db()
        self.assertEqual(appt.status, Appointment.Status.COMPLETED)

    def test_dentist_cannot_complete_future_slot(self):
        tomorrow = self._future_clinic_date()
        appt = self._create_confirmed_appointment(tomorrow, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(
            datetime.combine(timezone.localdate(), time(10, 30))
        )

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            get_resp = self.client.get(f"/api/appointments/staff/{appt.id}/")
            self.assertFalse(get_resp.data.get("can_complete"))
            response = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_can_complete_field_false_for_dentist_during_slot(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(10, 30)))

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.get(f"/api/appointments/staff/{appt.id}/")
            completed = self.client.patch(
                f"/api/appointments/staff/{appt.id}/",
                {"status": "completed"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data.get("can_complete"))
        self.assertFalse(response.data.get("can_mark_no_show"))
        self.assertEqual(completed.status_code, status.HTTP_400_BAD_REQUEST)

    def test_can_complete_field_true_for_dentist_after_end_time(self):
        today = timezone.localdate()
        while today.weekday() == 6:
            today += timedelta(days=1)
        appt = self._create_confirmed_appointment(today, time(10, 0), time(11, 0))
        mock_now = timezone.make_aware(datetime.combine(today, time(11, 0)))

        self._auth(self.dentist)
        with patch("appointments.services.timezone.localtime", return_value=mock_now):
            response = self.client.get(f"/api/appointments/staff/{appt.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data.get("can_complete"))
        self.assertTrue(response.data.get("can_mark_no_show"))

    def test_staff_list_puts_soonest_upcoming_before_recent_past(self):
        patient = User.objects.create_user(
            email="staff-order-patient@test.com",
            password="TestPass123!",
            first_name="Ord",
            last_name="Er",
        )
        UserRole.objects.create(user=patient, role=Role.objects.get(slug=Role.USER))
        today = timezone.localdate()
        yesterday = today - timedelta(days=1)
        while yesterday.weekday() == 6:
            yesterday -= timedelta(days=1)
        soon = today + timedelta(days=3)
        while soon.weekday() == 6:
            soon += timedelta(days=1)
        far = today + timedelta(days=21)
        while far.weekday() == 6:
            far += timedelta(days=1)

        def _visit(day, start, *, status=Appointment.Status.CONFIRMED):
            visit = Appointment.objects.create(
                patient=patient,
                appointment_date=day,
                start_time=start,
                end_time=time(start.hour + 1, start.minute),
                status=status,
                total_duration_minutes=60,
                total_amount=Decimal("500.00"),
            )
            visit.procedures.add(self.procedure)
            return visit

        past = _visit(yesterday, time(10, 0))
        later_today = _visit(today, time(15, 0))
        earlier_today = _visit(today, time(9, 0))
        future_soon = _visit(soon, time(11, 0))
        future_far = _visit(far, time(9, 0))
        cancelled_future = _visit(soon, time(14, 0), status=Appointment.Status.CANCELLED)

        self._auth(self.receptionist)
        listing = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": patient.id},
        )
        self.assertEqual(listing.status_code, status.HTTP_200_OK, listing.data)
        rows = listing.data if isinstance(listing.data, list) else listing.data["results"]
        self.assertEqual(
            [row["id"] for row in rows],
            [
                past.id,
                earlier_today.id,
                later_today.id,
                future_soon.id,
                future_far.id,
                cancelled_future.id,
            ],
        )

        confirmed = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": patient.id, "status": "confirmed"},
        )
        self.assertEqual(confirmed.status_code, status.HTTP_200_OK, confirmed.data)
        confirmed_rows = (
            confirmed.data if isinstance(confirmed.data, list) else confirmed.data["results"]
        )
        self.assertEqual(
            [row["id"] for row in confirmed_rows],
            [past.id, earlier_today.id, later_today.id, future_soon.id, future_far.id],
        )

        AppointmentChangeRequest.objects.create(
            appointment=future_far,
            requested_by=patient,
            request_type=AppointmentChangeRequest.RequestType.CANCEL,
            reason="Family event",
        )
        with_request = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": patient.id, "status": "confirmed"},
        )
        request_rows = (
            with_request.data
            if isinstance(with_request.data, list)
            else with_request.data["results"]
        )
        self.assertEqual(request_rows[0]["id"], future_far.id)
        self.assertEqual(
            [row["id"] for row in request_rows[1:]],
            [past.id, earlier_today.id, later_today.id, future_soon.id],
        )

    def test_staff_list_default_keeps_later_pending_above_earlier_cancelled(self):
        patient = User.objects.create_user(
            email="staff-pending-order@test.com",
            password="TestPass123!",
            first_name="Hold",
            last_name="First",
        )
        UserRole.objects.create(user=patient, role=Role.objects.get(slug=Role.USER))
        today = timezone.localdate()
        nearer = today + timedelta(days=4)
        while nearer.weekday() == 6:
            nearer += timedelta(days=1)
        farther = today + timedelta(days=18)
        while farther.weekday() == 6:
            farther += timedelta(days=1)

        def _visit(day, start, *, status):
            visit = Appointment.objects.create(
                patient=patient,
                appointment_date=day,
                start_time=start,
                end_time=time(start.hour + 1, start.minute),
                status=status,
                total_duration_minutes=60,
                total_amount=Decimal("500.00"),
            )
            visit.procedures.add(self.procedure)
            return visit

        cancelled_near = _visit(today, time(9, 0), status=Appointment.Status.CANCELLED)
        pending_far = _visit(farther, time(11, 0), status=Appointment.Status.PENDING)
        pending_near = _visit(nearer, time(15, 0), status=Appointment.Status.PENCIL_BOOKED)

        self._auth(self.receptionist)
        listing = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": patient.id},
        )
        self.assertEqual(listing.status_code, status.HTTP_200_OK, listing.data)
        rows = listing.data if isinstance(listing.data, list) else listing.data["results"]
        self.assertEqual(
            [row["id"] for row in rows],
            [pending_near.id, pending_far.id, cancelled_near.id],
        )

        closest = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": patient.id, "sort": "closest_date"},
        )
        closest_rows = (
            closest.data if isinstance(closest.data, list) else closest.data["results"]
        )
        self.assertEqual(
            [row["id"] for row in closest_rows],
            [cancelled_near.id, pending_near.id, pending_far.id],
        )

    def test_staff_list_excludes_monthly_braces_except_on_a_date(self):
        today = timezone.localdate()
        first = Appointment.objects.create(
            patient=self.patient,
            appointment_date=today,
            start_time=time(9, 0),
            end_time=time(10, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
            series_role=SERIES_FIRST,
        )
        first.procedures.add(self.procedure)
        monthly = Appointment.objects.create(
            patient=self.patient,
            appointment_date=today,
            start_time=time(11, 0),
            end_time=time(12, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("0.00"),
            series_role=SERIES_MONTHLY,
        )
        monthly.procedures.add(self.procedure)
        cleaning = Appointment.objects.create(
            patient=self.patient,
            appointment_date=today,
            start_time=time(14, 0),
            end_time=time(15, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("800.00"),
        )
        cleaning.procedures.add(self.procedure)

        self._auth(self.receptionist)
        listing = self.client.get("/api/appointments/staff/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK, listing.data)
        list_ids = [row["id"] for row in listing.data["results"]]
        self.assertIn(first.id, list_ids)
        self.assertIn(cleaning.id, list_ids)
        self.assertNotIn(monthly.id, list_ids)

        daily = self.client.get("/api/appointments/staff/", {"date": today.isoformat()})
        self.assertEqual(daily.status_code, status.HTTP_200_OK, daily.data)
        daily_ids = [row["id"] for row in daily.data["results"]]
        self.assertIn(monthly.id, daily_ids)
        self.assertIn(first.id, daily_ids)
        self.assertIn(cleaning.id, daily_ids)

        by_patient = self.client.get(
            "/api/appointments/staff/",
            {"patient_id": self.patient.id},
        )
        self.assertEqual(by_patient.status_code, status.HTTP_200_OK, by_patient.data)
        self.assertIn("results", by_patient.data)
        patient_ids = [row["id"] for row in by_patient.data["results"]]
        self.assertIn(first.id, patient_ids)
        self.assertIn(cleaning.id, patient_ids)
        self.assertNotIn(monthly.id, patient_ids)

    def test_staff_billing_excludes_monthly_braces(self):
        today = timezone.localdate()
        first = Appointment.objects.create(
            patient=self.patient,
            appointment_date=today,
            start_time=time(9, 0),
            end_time=time(10, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("500.00"),
            series_role=SERIES_FIRST,
        )
        monthly = Appointment.objects.create(
            patient=self.patient,
            appointment_date=today,
            start_time=time(11, 0),
            end_time=time(12, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("0.00"),
            series_role=SERIES_MONTHLY,
        )
        first_bill = BillingRecord.objects.create(
            patient=self.patient,
            appointment=first,
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0.00"),
        )
        monthly_bill = BillingRecord.objects.create(
            patient=self.patient,
            appointment=monthly,
            total_amount=Decimal("0.00"),
            amount_paid=Decimal("0.00"),
        )
        ordinary_bill = BillingRecord.objects.create(
            patient=self.patient,
            total_amount=Decimal("800.00"),
            amount_paid=Decimal("0.00"),
        )

        self._auth(self.receptionist)
        response = self.client.get(
            "/api/billing/staff/",
            {"patient_id": self.patient.id},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertIn("results", response.data)
        ids = [row["id"] for row in response.data["results"]]
        self.assertIn(first_bill.id, ids)
        self.assertIn(ordinary_bill.id, ids)
        self.assertNotIn(monthly_bill.id, ids)
