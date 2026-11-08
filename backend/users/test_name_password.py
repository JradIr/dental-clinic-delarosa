from unittest.mock import patch

from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.test import SimpleTestCase, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from users.models import Role, User, UserRole
from users.name_password import (
    NAME_LENGTH_ERROR,
    NAME_LETTERS_ERROR,
    PASSWORD_SPACE_ERROR,
    PASSWORD_SYMBOL_ERROR,
    PasswordComplexityValidator,
    validate_person_name,
)


class PasswordComplexityRuleTests(SimpleTestCase):
    def test_missing_symbol_is_rejected(self):
        with self.assertRaises(DjangoValidationError) as ctx:
            PasswordComplexityValidator().validate("ClinicVisit1")
        self.assertIn(PASSWORD_SYMBOL_ERROR, ctx.exception.messages)

    def test_complete_password_is_accepted(self):
        PasswordComplexityValidator().validate("TestPass123!")


class PersonNameRuleTests(SimpleTestCase):
    def test_allowed_names(self):
        for name in ["Maria", "Dela Rosa", "Anne-Marie", "O'Brien", "Peña", "Niña"]:
            self.assertEqual(validate_person_name(name), name)

    def test_trims_ends_only(self):
        self.assertEqual(validate_person_name("  Dela Rosa  "), "Dela Rosa")

    def test_digit_in_name_is_rejected(self):
        with self.assertRaises(ValidationError) as ctx:
            validate_person_name("Juan2")
        self.assertIn(NAME_LETTERS_ERROR, ctx.exception.detail)

    def test_name_length_limit(self):
        fifty = "A" * 50
        self.assertEqual(validate_person_name(fifty), fifty)
        with self.assertRaises(ValidationError) as ctx:
            validate_person_name("A" * 51)
        self.assertIn(NAME_LENGTH_ERROR, ctx.exception.detail)
        self.assertEqual(validate_person_name("Dela Rosa"), "Dela Rosa")


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class NamePasswordAPITests(APITestCase):
    def test_juan2_is_rejected_on_register(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "email": "juan2@test.com",
                "first_name": "Juan2",
                "last_name": "Santos",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(NAME_LETTERS_ERROR, str(response.data))
        self.assertFalse(User.objects.filter(email="juan2@test.com").exists())

    def test_dela_rosa_is_accepted_on_register(self):
        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": "delarosa@test.com",
                    "first_name": "Maria",
                    "last_name": "Dela Rosa",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        user = User.objects.get(email="delarosa@test.com")
        self.assertEqual(user.last_name, "Dela Rosa")

    def test_password_without_symbol_is_rejected_on_register(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "email": "weakpass@test.com",
                "first_name": "Pat",
                "last_name": "Ient",
                "password": "ClinicVisit1",
                "password_confirm": "ClinicVisit1",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(PASSWORD_SYMBOL_ERROR, str(response.data))
        self.assertFalse(User.objects.filter(email="weakpass@test.com").exists())

    def test_password_with_space_is_rejected_on_register(self):
        response = self.client.post(
            "/api/users/register/",
            {
                "email": "spacepass@test.com",
                "first_name": "Pat",
                "last_name": "Ient",
                "password": "Test Pass123!",
                "password_confirm": "Test Pass123!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(PASSWORD_SPACE_ERROR, str(response.data))
        self.assertFalse(User.objects.filter(email="spacepass@test.com").exists())

    def test_password_with_space_is_rejected_on_change_password(self):
        user = User.objects.create_user(
            email="changepass@test.com",
            password="TestPass123!",
            first_name="Change",
            last_name="Pass",
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        login = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        response = self.client.post(
            "/api/users/me/change-password/",
            {
                "current_password": "TestPass123!",
                "new_password": "New Pass456!",
                "new_password_confirm": "New Pass456!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(PASSWORD_SPACE_ERROR, str(response.data))
        user.refresh_from_db()
        self.assertTrue(user.check_password("TestPass123!"))

    def test_password_with_space_is_rejected_on_reset_password(self):
        user = User.objects.create_user(
            email="resetspace@test.com",
            password="TestPass123!",
            first_name="Reset",
            last_name="Space",
        )
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        response = self.client.post(
            "/api/users/password/reset/",
            {
                "uid": uid,
                "token": token,
                "new_password": "New Pass456!",
                "new_password_confirm": "New Pass456!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(PASSWORD_SPACE_ERROR, str(response.data))
        user.refresh_from_db()
        self.assertTrue(user.check_password("TestPass123!"))

    def test_existing_digit_name_is_not_rewritten_until_save(self):
        user = User.objects.create_user(
            email="legacyname@test.com",
            password="TestPass123!",
            first_name="Juan2",
            last_name="Santos",
        )
        UserRole.objects.create(user=user, role=Role.objects.get(slug=Role.USER))
        login = self.client.post(
            "/api/users/token/",
            {"email": user.email, "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        response = self.client.patch(
            "/api/users/me/",
            {"first_name": "Juan2", "phone": "09171234567"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.first_name, "Juan2")
