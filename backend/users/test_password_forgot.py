from unittest.mock import patch

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import Role, User, UserRole
from users.staff_management import ADMIN_FORGOT_PASSWORD_ERROR


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class ForgotPasswordAudienceTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="forgot-patient@test.com",
            password="TestPass123!",
            first_name="Pat",
            last_name="Ient",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))

        cls.dentist = User.objects.create_user(
            email="forgot-dentist@test.com",
            password="TestPass123!",
            first_name="Den",
            last_name="Tist",
        )
        UserRole.objects.create(user=cls.dentist, role=Role.objects.get(slug=Role.DENTIST))

        cls.receptionist = User.objects.create_user(
            email="forgot-recep@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tion",
        )
        UserRole.objects.create(
            user=cls.receptionist,
            role=Role.objects.get(slug=Role.RECEPTIONIST),
        )

        cls.admin = User.objects.create_user(
            email="forgot-admin@test.com",
            password="TestPass123!",
            first_name="Ada",
            last_name="Min",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))

        cls.superuser = User.objects.create_superuser(
            email="forgot-super@test.com",
            password="TestPass123!",
            first_name="Super",
            last_name="User",
        )

    def test_patient_page_sends_only_for_patient_accounts(self):
        with patch("users.views.can_deliver_email", return_value=True), patch(
            "users.views.send_password_reset_email",
            return_value=(True, ""),
        ) as send_mail:
            patient = self.client.post(
                "/api/users/password/forgot/",
                {"email": self.patient.email},
                format="json",
            )
            self.assertEqual(patient.status_code, status.HTTP_200_OK)
            send_mail.assert_called_once()
            self.assertEqual(send_mail.call_args.kwargs["recipient"], self.patient.email)

            send_mail.reset_mock()
            for email in (
                self.admin.email,
                self.superuser.email,
                self.dentist.email,
                self.receptionist.email,
            ):
                response = self.client.post(
                    "/api/users/password/forgot/",
                    {"email": email},
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_200_OK, email)
            send_mail.assert_not_called()

    def test_admin_page_sends_only_for_administrators(self):
        with patch("users.views.can_deliver_email", return_value=True), patch(
            "users.views.send_password_reset_email",
            return_value=(True, ""),
        ) as send_mail:
            for email in (self.admin.email, self.superuser.email):
                send_mail.reset_mock()
                response = self.client.post(
                    "/api/users/password/forgot-admin/",
                    {"email": email},
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_200_OK, email)
                send_mail.assert_called_once()
                self.assertEqual(send_mail.call_args.kwargs["recipient"], email)

            send_mail.reset_mock()
            for email in (
                self.patient.email,
                self.dentist.email,
                self.receptionist.email,
                "unknown-forgot@test.com",
            ):
                response = self.client.post(
                    "/api/users/password/forgot-admin/",
                    {"email": email},
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, email)
                self.assertEqual(response.data["detail"], ADMIN_FORGOT_PASSWORD_ERROR)
            send_mail.assert_not_called()

    def test_staff_user_record_reset_still_sends_for_dentist(self):
        actor = User.objects.create_user(
            email="forgot-manager@test.com",
            password="TestPass123!",
            first_name="Mgr",
            last_name="Admin",
        )
        UserRole.objects.create(user=actor, role=Role.objects.get(slug=Role.ADMIN))
        self.client.force_authenticate(user=actor)
        with patch("users.views.send_password_reset_email", return_value=(True, "")) as send_mail:
            response = self.client.post(
                f"/api/users/users/{self.dentist.id}/reset-password/"
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        send_mail.assert_called_once()
        self.assertEqual(send_mail.call_args.kwargs["recipient"], self.dentist.email)
