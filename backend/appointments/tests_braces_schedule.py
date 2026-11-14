from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.braces_schedule import (
    BRACES_INITIAL_PAYMENT,
    BRACES_PLAN_MONTHS,
    SUNDAY_SKIP_REASON,
    TAKEN_REASON,
    activate_braces_monthly_schedule,
    attach_braces_schedule,
    iter_monthly_visits,
    skip_saved_sunday_braces_visits,
)
from appointments.models import Appointment, BracesPlanVisit, Procedure
from appointments.services import generate_time_slots
from billing.models import BillingRecord
from users.models import PatientProfile, Role, User, UserRole


def _next_clinic_day():
    """A future clinic day whose day-of-month exists in every month."""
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
class BracesMonthlyScheduleTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="braces-patient@test.com",
            password="TestPass123!",
            first_name="Bra",
            last_name="Ces",
            phone="09171234567",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))
        profile, _ = PatientProfile.objects.get_or_create(user=cls.patient)
        profile.date_of_birth = date(1995, 5, 15)
        profile.save(update_fields=["date_of_birth"])

        cls.other = User.objects.create_user(
            email="other-chair@test.com",
            password="TestPass123!",
            first_name="Other",
            last_name="Chair",
        )
        UserRole.objects.create(user=cls.other, role=Role.objects.get(slug=Role.USER))

        cls.receptionist = User.objects.create_user(
            email="braces-reception@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )
        cls.braces = Procedure.objects.get(slug="braces-orthodontics")

    def test_monthly_dates_run_from_the_first_visit_through_three_years(self):
        visits = iter_monthly_visits(date(2026, 11, 4))
        dates = [visit["date"] for visit in visits]

        self.assertEqual(dates[0], date(2026, 11, 4))
        self.assertEqual(dates[1], date(2026, 12, 4))
        self.assertEqual(dates[2], date(2027, 1, 4))
        self.assertEqual(dates[-1], date(2029, 11, 4))
        self.assertEqual(len(dates), BRACES_PLAN_MONTHS + 1)
        self.assertTrue(all(day is not None and day.day == 4 for day in dates))

    def test_braces_initial_payment_is_stored_with_the_orthodontics_price(self):
        self.braces.refresh_from_db()
        self.assertEqual(self.braces.price, Decimal("50000.00"))
        self.assertEqual(self.braces.initial_payment, BRACES_INITIAL_PAYMENT)
        self.assertEqual(self.braces.initial_payment, Decimal("5000.00"))

    def test_booking_reserves_each_month_and_skips_a_taken_slot(self):
        appt_date = _next_clinic_day()
        slots = generate_time_slots(appt_date, self.braces.duration_minutes)
        self.assertTrue(slots)
        start_label = slots[0]["start_time"]
        start = datetime.strptime(start_label, "%H:%M").time()
        end = (
            datetime.combine(appt_date, start)
            + timedelta(minutes=self.braces.duration_minutes)
        ).time()
        taken_day = iter_monthly_visits(appt_date)[1]["date"]
        Appointment.objects.create(
            patient=self.other,
            appointment_date=taken_day,
            start_time=start,
            end_time=end,
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=self.braces.duration_minutes,
            total_amount=Decimal("0"),
        )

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

        schedule = response.data["braces_schedule"]
        booked_dates = [row["date"] for row in schedule["booked"]]
        skipped_dates = [row["date"] for row in schedule["skipped"]]
        self.assertEqual(booked_dates, [appt_date.isoformat()])
        self.assertEqual(skipped_dates, [])
        self.assertEqual(schedule["initial_payment"], "5000.00")
        self.assertEqual(schedule["orthodontics_price"], "50000.00")
        self.assertEqual(response.data["total_amount"], "5000.00")
        self.assertEqual(response.data["series_role"], "braces_first")

        bill = BillingRecord.objects.get(appointment_id=response.data["id"])
        self.assertEqual(bill.total_amount, Decimal("5000.00"))
        self.assertEqual(bill.description, "Braces initial payment")
        self.assertEqual(
            BillingRecord.objects.filter(patient=self.patient).count(),
            1,
        )
        self.assertEqual(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
            ).count(),
            0,
        )

        first = Appointment.objects.get(pk=response.data["id"])
        plan = activate_braces_monthly_schedule(first)
        self.assertIsNotNone(plan)
        schedule = {
            "booked": [
                {"date": visit.visit_date.isoformat()}
                for visit in plan.visits.filter(
                    status=BracesPlanVisit.Status.BOOKED
                ).order_by("month_offset")
                if visit.visit_date
            ],
            "skipped": [
                {"date": visit.visit_date.isoformat(), "reason": visit.skip_reason}
                for visit in plan.visits.filter(
                    status=BracesPlanVisit.Status.SKIPPED
                ).order_by("month_offset")
            ],
        }
        booked_dates = [row["date"] for row in schedule["booked"]]
        skipped_dates = [row["date"] for row in schedule["skipped"]]
        expected_booked = []
        expected_skipped = []
        for visit in iter_monthly_visits(appt_date):
            day = visit["date"]
            if day is None:
                continue
            if day.weekday() == 6 or day == taken_day:
                expected_skipped.append(day)
            else:
                expected_booked.append(day)
        self.assertEqual(booked_dates, [day.isoformat() for day in expected_booked])
        self.assertEqual(skipped_dates, [day.isoformat() for day in expected_skipped])
        skipped_by_date = {row["date"]: row["reason"] for row in schedule["skipped"]}
        if taken_day.weekday() == 6:
            self.assertEqual(skipped_by_date[taken_day.isoformat()], SUNDAY_SKIP_REASON)
        else:
            self.assertEqual(skipped_by_date[taken_day.isoformat()], TAKEN_REASON)
        self.assertEqual(
            Appointment.objects.filter(
                patient=self.patient,
                series_role="braces_monthly",
                total_amount=Decimal("0"),
            ).count(),
            len(expected_booked) - 1,
        )

        history = self.client.get("/api/appointments/braces-plans/")
        self.assertEqual(history.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [row["date"] for row in history.data[0]["booked"]],
            booked_dates,
        )
        self.assertEqual(
            [row["date"] for row in history.data[0]["skipped"]],
            skipped_dates,
        )

        self.client.force_authenticate(user=self.receptionist)
        staff_history = self.client.get(
            "/api/appointments/staff/braces-plans/",
            {"patient_id": self.patient.id},
        )
        self.assertEqual(staff_history.status_code, status.HTTP_200_OK)
        self.assertEqual(staff_history.data[0]["booked"], history.data[0]["booked"])
        self.assertEqual(staff_history.data[0]["skipped"], history.data[0]["skipped"])
        self.assertEqual(staff_history.data[0]["initial_payment"], "5000.00")

    def test_sunday_month_is_skipped_not_moved(self):
        first_day = date(2026, 1, 1)
        self.assertNotEqual(first_day.weekday(), 6)
        sunday = date(2026, 2, 1)
        self.assertEqual(sunday.weekday(), 6)

        first = Appointment.objects.create(
            patient=self.patient,
            appointment_date=first_day,
            start_time=time(10, 0),
            end_time=time(11, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("5000.00"),
        )
        first.procedures.add(self.braces)
        attach_braces_schedule(first, [self.braces])
        plan = activate_braces_monthly_schedule(first)
        sunday_row = plan.visits.get(month_offset=1)
        self.assertEqual(sunday_row.status, BracesPlanVisit.Status.SKIPPED)
        self.assertEqual(sunday_row.skip_reason, SUNDAY_SKIP_REASON)
        self.assertIsNone(sunday_row.appointment)
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.patient,
                appointment_date=sunday,
                status__in=Appointment.ACTIVE_STATUSES,
            ).exists()
        )

    def test_saved_sunday_visits_are_cancelled_not_moved(self):
        sunday = date(2026, 2, 1)
        self.assertEqual(sunday.weekday(), 6)
        first = Appointment.objects.create(
            patient=self.patient,
            appointment_date=date(2026, 1, 1),
            start_time=time(10, 0),
            end_time=time(11, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("5000.00"),
            series_role="braces_first",
        )
        first.procedures.add(self.braces)
        plan = attach_braces_schedule(first, [self.braces])
        sunday_appt = Appointment.objects.create(
            patient=self.patient,
            appointment_date=sunday,
            start_time=time(10, 0),
            end_time=time(11, 0),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=60,
            total_amount=Decimal("0"),
            series_role="braces_monthly",
        )
        row = BracesPlanVisit.objects.create(
            plan=plan,
            month_offset=1,
            visit_date=sunday,
            status=BracesPlanVisit.Status.BOOKED,
            appointment=sunday_appt,
        )

        skip_saved_sunday_braces_visits()
        sunday_appt.refresh_from_db()
        row.refresh_from_db()
        self.assertEqual(sunday_appt.status, Appointment.Status.CANCELLED)
        self.assertEqual(row.status, BracesPlanVisit.Status.SKIPPED)
        self.assertEqual(row.skip_reason, SUNDAY_SKIP_REASON)
        self.assertIsNone(row.appointment)
        self.assertFalse(
            Appointment.objects.filter(
                patient=self.patient,
                appointment_date=sunday + timedelta(days=1),
            ).exists()
        )
