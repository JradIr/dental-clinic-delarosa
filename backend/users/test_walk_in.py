from unittest.mock import patch

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, Procedure
from users.models import Role, User, UserRole
from users.walk_in import is_walk_in_placeholder_email


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class WalkInPatientAPITestCase(APITestCase):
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

    def test_receptionist_creates_walk_in_with_phone_only(self):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/patients/walk-in/",
            {
                "first_name": "Walk",
                "last_name": "In",
                "phone": "09171234567",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["is_walk_in_account"])
        self.assertTrue(is_walk_in_placeholder_email(response.data["email"]))
        self.assertIsNone(response.data["email_verified_at"])

        user = User.objects.get(pk=response.data["id"])
        self.assertTrue(user.is_active)
        self.assertFalse(user.has_usable_password())
        self.assertEqual(list(user.role_slugs), ["user"])

    def test_walk_in_cannot_login(self):
        self._auth(self.receptionist)
        created = self.client.post(
            "/api/patients/walk-in/",
            {
                "first_name": "No",
                "last_name": "Login",
                "phone": "09179876543",
            },
            format="json",
        )
        email = created.data["email"]
        self.client.force_authenticate(user=None)

        response = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "anything"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("invalid credentials", str(response.data).lower())

    def test_public_register_still_requires_email_and_password(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "first_name": "Online",
                "last_name": "Patient",
                "phone": "09171112222",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_staff_books_appointment_for_walk_in_patient(self):
        from datetime import time, timedelta

        from django.utils import timezone

        self._auth(self.receptionist)
        created = self.client.post(
            "/api/patients/walk-in/",
            {
                "first_name": "Book",
                "last_name": "Now",
                "phone": "09173334444",
            },
            format="json",
        )
        patient_id = created.data["id"]
        tomorrow = timezone.localdate() + timedelta(days=2)
        while tomorrow.weekday() == 6:
            tomorrow += timedelta(days=1)

        slots = self.client.get(
            "/api/appointments/staff/slots/",
            {"date": tomorrow.isoformat(), "duration_minutes": 60},
        )
        start_time = slots.data["slots"][0]["start_time"]

        book = self.client.post(
            "/api/appointments/staff/",
            {
                "patient_id": patient_id,
                "appointment_date": tomorrow.isoformat(),
                "start_time": start_time,
                "procedure_ids": [Procedure.objects.get(slug="cleaning").id],
                "booking_type": "pencil",
                "booking_source": "walk_in",
            },
            format="json",
        )
        self.assertEqual(book.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Appointment.objects.filter(patient_id=patient_id).count(), 1)

    def test_staff_can_add_real_email_to_walk_in(self):
        self._auth(self.receptionist)
        created = self.client.post(
            "/api/patients/walk-in/",
            {
                "first_name": "Email",
                "last_name": "Later",
                "phone": "09175556666",
            },
            format="json",
        )
        patient_id = created.data["id"]
        response = self.client.patch(
            f"/api/patients/{patient_id}/",
            {"email": "walkin.real@test.com"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "walkin.real@test.com")
        self.assertFalse(response.data["is_walk_in_account"])

    @patch("users.patient_views.can_deliver_email", return_value=True)
    @patch("users.patient_views.send_patient_password_invite", return_value=(True, None))
    def test_staff_registers_patient_without_choosing_password(self, mock_send, _ready):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/patients/",
            {
                "first_name": "Invited",
                "last_name": "Patient",
                "email": "invited.patient@test.com",
                "phone": "09171234567",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        user = User.objects.get(email="invited.patient@test.com")
        self.assertTrue(user.has_usable_password())
        self.assertFalse(user.check_password("TestPass123!"))
        self.assertIn("user", user.role_slugs)
        mock_send.assert_called_once()

    @patch("users.patient_views.can_deliver_email", return_value=True)
    @patch("users.patient_views.send_patient_password_invite", return_value=(False, "resend down"))
    def test_staff_register_fails_when_password_email_cannot_send(self, _send, _ready):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/patients/",
            {
                "first_name": "No",
                "last_name": "Mail",
                "email": "no.mail@test.com",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("password email", response.data["detail"].lower())
        self.assertFalse(User.objects.filter(email="no.mail@test.com").exists())

    @patch("users.patient_views.can_deliver_email", return_value=False)
    @patch("users.patient_views.send_patient_password_invite")
    def test_demo_account_skips_invite_and_can_log_in(self, mock_send, _ready):
        self._auth(self.receptionist)
        response = self.client.post(
            "/api/patients/",
            {
                "first_name": "Demo",
                "last_name": "Tester",
                "email": "demo.tester@example.com",
                "demo_account": True,
                "password": "TestPass123!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        mock_send.assert_not_called()
        user = User.objects.get(email="demo.tester@example.com")
        self.assertTrue(user.check_password("TestPass123!"))
        self.assertIsNotNone(user.email_verified_at)
        self.client.force_authenticate(user=None)
        login = self.client.post(
            "/api/users/token/",
            {"email": "demo.tester@example.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, status.HTTP_200_OK, login.data)

    @patch("users.patient_views.send_patient_password_invite")
    def test_demo_account_rejects_duplicate_and_weak_password(self, mock_send):
        self._auth(self.receptionist)
        weak = self.client.post(
            "/api/patients/",
            {
                "first_name": "Demo",
                "last_name": "Weak",
                "email": "demo.weak@example.com",
                "demo_account": True,
                "password": "short",
            },
            format="json",
        )
        self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)
        mock_send.assert_not_called()
        self.assertFalse(User.objects.filter(email="demo.weak@example.com").exists())

        created = self.client.post(
            "/api/patients/",
            {
                "first_name": "Demo",
                "last_name": "One",
                "email": "demo.unique@example.com",
                "demo_account": True,
                "password": "TestPass123!",
            },
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.data)
        duplicate = self.client.post(
            "/api/patients/",
            {
                "first_name": "Demo",
                "last_name": "Two",
                "email": "Demo.Unique@example.com",
                "demo_account": True,
                "password": "TestPass123!",
            },
            format="json",
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            User.objects.filter(email__iexact="demo.unique@example.com").count(),
            1,
        )

    def test_patient_list_hides_deactivated_until_included(self):
        self._auth(self.receptionist)
        gone = User.objects.create_user(
            email="gone.patient@test.com",
            password="TestPass123!",
            first_name="Gone",
            last_name="Patient",
        )
        UserRole.objects.create(user=gone, role=Role.objects.get(slug=Role.USER))
        gone.soft_delete()

        hidden = self.client.get("/api/patients/")
        self.assertEqual(hidden.status_code, status.HTTP_200_OK)
        emails = [row["email"] for row in hidden.data["results"]]
        self.assertNotIn("gone.patient@test.com", emails)
        self.assertIn("patient@test.com", emails)
        self.assertEqual(hidden.data["count"], len(emails))

        shown = self.client.get("/api/patients/?status=all")
        self.assertEqual(shown.status_code, status.HTTP_200_OK)
        included = [row["email"] for row in shown.data["results"]]
        self.assertIn("gone.patient@test.com", included)
        self.assertIn("patient@test.com", included)
        self.assertGreater(shown.data["count"], hidden.data["count"])

        inactive = self.client.get("/api/patients/?status=inactive")
        self.assertEqual(inactive.status_code, status.HTTP_200_OK)
        inactive_emails = [row["email"] for row in inactive.data["results"]]
        self.assertIn("gone.patient@test.com", inactive_emails)
        self.assertNotIn("patient@test.com", inactive_emails)

        detail = self.client.get(f"/api/patients/{gone.id}/")
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertFalse(detail.data["is_active"])

    def test_patient_list_sorts_on_the_server(self):
        self._auth(self.receptionist)
        role = Role.objects.get(slug=Role.USER)
        zeta = User.objects.create_user(
            email="zeta.sort@test.com",
            password="TestPass123!",
            first_name="Zeta",
            last_name="Last",
            phone="09179999999",
        )
        UserRole.objects.create(user=zeta, role=role)
        alpha = User.objects.create_user(
            email="alpha.sort@test.com",
            password="TestPass123!",
            first_name="Alpha",
            last_name="First",
            phone="",
        )
        UserRole.objects.create(user=alpha, role=role)

        newest = self.client.get("/api/patients/?sort=newest")
        newest_emails = [row["email"] for row in newest.data["results"]]
        self.assertLess(newest_emails.index("alpha.sort@test.com"), newest_emails.index("zeta.sort@test.com"))

        names = self.client.get("/api/patients/?sort=name_asc")
        name_emails = [row["email"] for row in names.data["results"]]
        self.assertLess(name_emails.index("alpha.sort@test.com"), name_emails.index("zeta.sort@test.com"))

        phones = self.client.get("/api/patients/?sort=phone")
        phone_emails = [row["email"] for row in phones.data["results"]]
        self.assertLess(phone_emails.index("zeta.sort@test.com"), phone_emails.index("alpha.sort@test.com"))
        self.assertEqual(phones.data["count"], len(phone_emails))
