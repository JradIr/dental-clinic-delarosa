from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.clinic_config import add_clinic_open_hours
from appointments.models import Appointment, Procedure
from appointments.services import (
    PHONE_HOLD_CAP_MESSAGE,
    check_patient_can_book_online,
    check_phone_has_unpaid_online_hold,
    get_daily_appointment_count,
    release_expired_unpaid_holds,
)
from billing.models import BillingRecord
from notifications.models import Notification
from users.models import Role, User, UserRole


def _patient(email):
    user = User.objects.create_user(
        email=email,
        password="TestPass123!",
        first_name="Pat",
        last_name="Ient",
        email_verified_at=timezone.now(),
    )
    UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
    return user


def _visit(patient, *, on_date, status, expires_at=None, booking_source="online"):
    return Appointment.objects.create(
        patient=patient,
        appointment_date=on_date,
        start_time=time(9, 0),
        end_time=time(9, 30),
        status=status,
        booking_source=booking_source,
        pencil_expires_at=expires_at,
        total_amount=Decimal("500.00"),
    )


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class UnpaidHoldExpiryTests(TestCase):
    def setUp(self):
        self.patient = _patient("hold-patient@test.com")
        self.yesterday = timezone.localdate() - timedelta(days=1)
        self.tomorrow = timezone.localdate() + timedelta(days=1)

    def test_past_unpaid_pencil_is_cancelled_and_kept(self):
        appointment = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=appointment,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
        )

        released = release_expired_unpaid_holds(patient=self.patient)

        appointment.refresh_from_db()
        self.assertEqual(len(released), 1)
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)
        self.assertEqual(
            appointment.cancellation_reason,
            Appointment.CancellationReason.HOLD_EXPIRED,
        )
        self.assertEqual(
            appointment.get_cancellation_reason_display(),
            "Expired — not paid in time",
        )
        bill = appointment.billing
        bill.refresh_from_db()
        self.assertEqual(bill.total_amount, Decimal("0"))
        self.assertEqual(bill.amount_paid, Decimal("0"))
        self.assertEqual(bill.payment_status, BillingRecord.PaymentStatus.VOID)
        self.assertNotEqual(bill.payment_status, BillingRecord.PaymentStatus.PAID)
        self.assertEqual(get_daily_appointment_count(self.yesterday), 0)
        self.assertIsNone(check_patient_can_book_online(self.patient))
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                appointment=appointment,
                notification_type=Notification.Type.APPOINTMENT_CANCELLED,
            ).count(),
            1,
        )

    def test_past_unpaid_pending_is_cancelled(self):
        appointment = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.PENDING,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        release_expired_unpaid_holds()
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)

    def test_past_confirmed_stays_active(self):
        appointment = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.CONFIRMED,
        )
        release_expired_unpaid_holds()
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CONFIRMED)

    def test_past_hold_with_payment_stays(self):
        appointment = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.PENDING,
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=appointment,
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("200.00"),
        )
        release_expired_unpaid_holds()
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.PENDING)

    def test_pencil_expires_when_four_hour_window_ends_first(self):
        appointment = _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        release_expired_unpaid_holds(patient=self.patient)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)
        self.assertEqual(
            appointment.cancellation_reason,
            Appointment.CancellationReason.HOLD_EXPIRED,
        )

    def test_cancelled_without_fee_is_not_paid(self):
        bill = BillingRecord.objects.create(
            patient=self.patient,
            description="Cancelled — no cancellation fee",
            total_amount=Decimal("0"),
            amount_paid=Decimal("0"),
        )
        bill.refresh_from_db()
        self.assertEqual(bill.payment_status, BillingRecord.PaymentStatus.VOID)

    def test_zero_amount_walk_in_stays_paid(self):
        bill = BillingRecord.objects.create(
            patient=self.patient,
            description="Walk-in consult",
            total_amount=Decimal("0"),
            amount_paid=Decimal("0"),
        )
        bill.refresh_from_db()
        self.assertEqual(bill.payment_status, BillingRecord.PaymentStatus.PAID)

    def test_unconfirmed_cash_visit_cancels_after_start_and_stays_before(self):
        receptionist = User.objects.create_user(
            email="cash-hold-recep@test.com",
            password="TestPass123!",
            first_name="Cash",
            last_name="Recep",
        )
        UserRole.objects.create(
            user=receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )
        future = _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=None,
            booking_source=Appointment.BookingSource.WALK_IN,
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=future,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )
        past = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.PENDING,
            expires_at=None,
            booking_source=Appointment.BookingSource.WALK_IN,
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=past,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )

        released = release_expired_unpaid_holds(patient=self.patient)
        future.refresh_from_db()
        past.refresh_from_db()

        self.assertEqual(future.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(len(released), 1)
        self.assertEqual(past.status, Appointment.Status.CANCELLED)
        self.assertEqual(past.cancellation_fee, Decimal("0"))
        self.assertEqual(
            past.cancellation_reason,
            Appointment.CancellationReason.CASH_NOT_CONFIRMED,
        )
        self.assertEqual(
            past.get_cancellation_reason_display(),
            "Cash was not confirmed before the visit",
        )
        self.assertNotEqual(past.status, Appointment.Status.COMPLETED)
        self.assertFalse(past.is_active)
        bill = past.billing
        bill.refresh_from_db()
        self.assertEqual(bill.amount_paid, Decimal("0"))
        self.assertNotEqual(bill.payment_status, BillingRecord.PaymentStatus.PAID)
        future.delete()
        self.assertIsNone(check_patient_can_book_online(self.patient))
        self.assertEqual(
            Notification.objects.filter(
                user=self.patient,
                appointment=past,
                notification_type=Notification.Type.APPOINTMENT_CANCELLED,
            ).count(),
            1,
        )
        self.assertEqual(
            Notification.objects.filter(
                user=receptionist,
                appointment=past,
                notification_type=Notification.Type.APPOINTMENT_CANCELLED,
            ).count(),
            1,
        )

    def test_staff_cash_commitment_does_not_expire_with_pencil_window(self):
        appointment = _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=None,
            booking_source=Appointment.BookingSource.WALK_IN,
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=appointment,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )
        released = release_expired_unpaid_holds(patient=self.patient)
        appointment.refresh_from_db()
        self.assertEqual(released, [])
        self.assertEqual(appointment.status, Appointment.Status.PENCIL_BOOKED)
        self.assertEqual(get_daily_appointment_count(self.tomorrow), 1)

    def test_online_cash_hold_expires_with_open_hours_window(self):
        appointment = _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=appointment,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )
        release_expired_unpaid_holds(patient=self.patient)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)
        self.assertEqual(
            appointment.cancellation_reason,
            Appointment.CancellationReason.HOLD_EXPIRED,
        )
        self.assertEqual(appointment.cancellation_fee, Decimal("0"))

    def test_online_hold_is_not_cancelled_at_visit_start_before_window_ends(self):
        appointment = _visit(
            self.patient,
            on_date=self.yesterday,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() + timedelta(hours=2),
        )
        released = release_expired_unpaid_holds(patient=self.patient)
        appointment.refresh_from_db()
        self.assertEqual(released, [])
        self.assertEqual(appointment.status, Appointment.Status.PENCIL_BOOKED)

    def test_gcash_unpaid_pencil_still_expires_after_four_hours(self):
        appointment = _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=appointment,
            description="Cleaning",
            total_amount=Decimal("500.00"),
            amount_paid=Decimal("0"),
            payment_method="",
        )
        release_expired_unpaid_holds(patient=self.patient)
        appointment.refresh_from_db()
        self.assertEqual(appointment.status, Appointment.Status.CANCELLED)

    def test_future_pencil_inside_window_still_blocks_booking(self):
        _visit(
            self.patient,
            on_date=self.tomorrow,
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() + timedelta(hours=3),
        )
        self.assertIsNotNone(check_patient_can_book_online(self.patient))


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class UnpaidHoldHistoryApiTests(APITestCase):
    def setUp(self):
        self.patient = _patient("hold-api@test.com")
        Procedure.objects.get_or_create(
            slug="hold-expiry-cleaning",
            defaults={
                "name": "Cleaning",
                "category": "minor",
                "duration_minutes": 30,
                "price": Decimal("500.00"),
            },
        )

    def test_patient_lists_expired_hold_under_history(self):
        appointment = _visit(
            self.patient,
            on_date=timezone.localdate() - timedelta(days=1),
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        self.client.force_authenticate(self.patient)

        active = self.client.get("/api/appointments/?status=active")
        history = self.client.get("/api/appointments/?status=history")

        self.assertEqual(active.status_code, status.HTTP_200_OK)
        self.assertEqual(history.status_code, status.HTTP_200_OK)
        active_ids = [row["id"] for row in active.data["results"]] if isinstance(active.data, dict) else [row["id"] for row in active.data]
        history_rows = history.data["results"] if isinstance(history.data, dict) else history.data
        self.assertNotIn(appointment.id, active_ids)
        match = next(row for row in history_rows if row["id"] == appointment.id)
        self.assertEqual(match["status"], "cancelled")
        self.assertEqual(match["cancellation_reason"], "hold_expired")
        self.assertEqual(match["cancellation_reason_label"], "Expired — not paid in time")

    def test_voided_hold_is_not_reported_as_paid(self):
        expired = _visit(
            self.patient,
            on_date=timezone.localdate() - timedelta(days=1),
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        BillingRecord.objects.create(
            patient=self.patient,
            appointment=expired,
            description="Cleaning",
            total_amount=Decimal("1000.00"),
            amount_paid=Decimal("0"),
        )
        release_expired_unpaid_holds(patient=self.patient)
        expired.refresh_from_db()
        self.assertEqual(expired.status, Appointment.Status.CANCELLED)

        live = BillingRecord.objects.create(
            patient=self.patient,
            description="Cleaning",
            total_amount=Decimal("1000.00"),
            amount_paid=Decimal("0"),
        )
        self.client.force_authenticate(self.patient)
        response = self.client.get("/api/billing/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        by_id = {row["id"]: row for row in rows}
        self.assertIn(live.id, by_id)
        self.assertEqual(by_id[live.id]["payment_status"], "unpaid")
        self.assertEqual(Decimal(by_id[live.id]["total_amount"]), Decimal("1000.00"))
        voided = next(row for row in rows if row["id"] != live.id)
        self.assertEqual(voided["payment_status"], "void")
        self.assertNotEqual(voided["payment_status"], "paid")
        self.assertEqual(Decimal(voided["total_amount"]), Decimal("0"))
        self.assertEqual(Decimal(voided["balance"]), Decimal("0"))


class ClinicOpenHoursHoldTests(TestCase):
    def _at(self, day, hour, minute=0):
        return timezone.make_aware(datetime.combine(day, time(hour, minute)))

    def test_weekday_hours_count_straight_through(self):
        wednesday = date(2026, 11, 11)
        end = add_clinic_open_hours(self._at(wednesday, 10), 4)
        self.assertEqual(end, self._at(wednesday, 14))

    def test_hours_after_close_and_sunday_do_not_count(self):
        saturday = date(2026, 11, 14)
        end = add_clinic_open_hours(self._at(saturday, 17), 4)
        self.assertEqual(end, self._at(date(2026, 11, 16), 12))

    def test_closed_booking_starts_clock_at_next_open(self):
        sunday = date(2026, 11, 15)
        end = add_clinic_open_hours(self._at(sunday, 12), 4)
        self.assertEqual(end, self._at(date(2026, 11, 16), 13))


class PhoneUnpaidHoldCapTests(TestCase):
    def test_same_phone_on_another_account_is_blocked(self):
        first = _patient("phone-hold-a@test.com")
        first.phone = "09171234567"
        first.save(update_fields=["phone"])
        second = _patient("phone-hold-b@test.com")
        second.phone = "+63 917 123 4567"
        second.save(update_fields=["phone"])
        _visit(
            first,
            on_date=timezone.localdate() + timedelta(days=1),
            status=Appointment.Status.PENCIL_BOOKED,
            expires_at=timezone.now() + timedelta(hours=3),
        )
        self.assertEqual(
            check_phone_has_unpaid_online_hold(second.phone),
            PHONE_HOLD_CAP_MESSAGE,
        )
        self.assertIsNone(check_patient_can_book_online(second))


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class PhoneUnpaidHoldBookingApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        from users.models import PatientProfile

        cls.first = _patient("phone-api-a@test.com")
        cls.first.phone = "09175551111"
        cls.first.save(update_fields=["phone"])
        profile, _ = PatientProfile.objects.get_or_create(user=cls.first)
        profile.date_of_birth = date(1994, 1, 1)
        profile.save(update_fields=["date_of_birth"])

        cls.second = _patient("phone-api-b@test.com")
        cls.second.phone = "09175551111"
        cls.second.save(update_fields=["phone"])
        profile, _ = PatientProfile.objects.get_or_create(user=cls.second)
        profile.date_of_birth = date(1994, 2, 2)
        profile.save(update_fields=["date_of_birth"])

        cls.receptionist = User.objects.create_user(
            email="phone-api-staff@test.com",
            password="TestPass123!",
            first_name="Staff",
            last_name="Book",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )
        cls.procedure = Procedure.objects.filter(is_active=True).exclude(
            slug="braces-orthodontics"
        ).first()

    def _payload(self, start_offset=0):
        from appointments.services import generate_time_slots

        visit_date = timezone.localdate() + timedelta(days=3)
        while visit_date.weekday() == 6:
            visit_date += timedelta(days=1)
        slots = generate_time_slots(visit_date, self.procedure.duration_minutes)
        return {
            "appointment_date": visit_date.isoformat(),
            "start_time": slots[start_offset]["start_time"],
            "procedure_ids": [self.procedure.id],
            "booking_type": "pencil",
        }

    def test_second_account_with_same_phone_is_rejected(self):
        self.client.force_authenticate(self.first)
        first = self.client.post("/api/appointments/", self._payload(), format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED, first.data)

        self.client.force_authenticate(self.second)
        second = self.client.post(
            "/api/appointments/", self._payload(start_offset=1), format="json"
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("already has a visit on hold", str(second.data).lower())

    def test_staff_can_still_book_an_extra_visit(self):
        self.client.force_authenticate(self.first)
        first = self.client.post("/api/appointments/", self._payload(), format="json")
        self.assertEqual(first.status_code, status.HTTP_201_CREATED, first.data)

        payload = self._payload(start_offset=1)
        payload["patient_id"] = self.first.id
        self.client.force_authenticate(self.receptionist)
        extra = self.client.post("/api/appointments/staff/", payload, format="json")
        self.assertEqual(extra.status_code, status.HTTP_201_CREATED, extra.data)
        extra_visit = Appointment.objects.get(pk=extra.data["id"])
        self.assertIsNone(extra_visit.pencil_expires_at)
        self.assertEqual(extra_visit.booking_source, Appointment.BookingSource.WALK_IN)
