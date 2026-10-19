from unittest.mock import patch

from django.test import SimpleTestCase, TestCase, override_settings

from appointments.models import ClinicSetting

from notifications.sms_utils import UNISMS_URL, is_sms_configured, send_clinic_sms, to_ph_number

FAKE_MOBILE = "639171234567"
FAKE_RECIPIENT = "+639171234567"


class PhoneNormalizeTests(SimpleTestCase):
    def test_local_international_and_spaced_forms(self):
        for raw in (
            "09171234567",
            "0917 123 4567",
            "+639171234567",
            "639171234567",
        ):
            self.assertEqual(to_ph_number(raw), FAKE_MOBILE, raw)

    def test_rejects_empty_short_and_landline(self):
        self.assertEqual(to_ph_number(""), "")
        self.assertEqual(to_ph_number("123"), "")
        self.assertEqual(to_ph_number("0281234567"), "")
        self.assertEqual(to_ph_number("632812345678"), "")


def _created(status_code=201, reference="msg_test", sms_status="pending"):
    response = type("Response", (), {})()
    response.status_code = status_code
    response.ok = 200 <= status_code < 300
    response.text = ""
    response.json = lambda: {
        "message": {"reference_id": reference, "status": sms_status},
    }
    return response


@override_settings(UNISMS_SECRET_KEY="test-secret-not-real", UNISMS_SENDER_ID="Unisoft")
class SendClinicSmsTests(TestCase):
    def setUp(self):
        ClinicSetting.objects.update_or_create(
            key="sms_enabled",
            defaults={"value": "true", "description": "test"},
        )

    @patch("notifications.sms_utils.requests.post")
    def test_disabled_does_not_post(self, post):
        ClinicSetting.objects.filter(key="sms_enabled").update(value="false")
        sent, error = send_clinic_sms("09171234567", "Hello")
        self.assertFalse(sent)
        self.assertEqual(error, "SMS disabled")
        post.assert_not_called()

    @override_settings(UNISMS_SECRET_KEY="")
    @patch("notifications.sms_utils.requests.post")
    def test_empty_key_skips(self, post):
        self.assertFalse(is_sms_configured())
        sent, error = send_clinic_sms("09171234567", "Hello")
        self.assertFalse(sent)
        self.assertEqual(error, "SMS not configured")
        post.assert_not_called()

    @patch("notifications.sms_utils.requests.post")
    def test_09_and_plus_63_mock_201(self, post):
        post.return_value = _created(sms_status="sent")
        for raw in ("09171234567", "+639171234567"):
            post.reset_mock()
            sent, error = send_clinic_sms(raw, "Hello")
            self.assertTrue(sent, raw)
            self.assertEqual(error, "")
            self.assertEqual(post.call_args.args[0], UNISMS_URL)
            payload = post.call_args.kwargs["json"]
            self.assertEqual(payload["recipient"], FAKE_RECIPIENT)
            self.assertEqual(payload["sender_id"], "Unisoft")
            self.assertEqual(payload["content"], "Hello")
            auth = post.call_args.kwargs["auth"]
            self.assertEqual(auth.username, "test-secret-not-real")
            self.assertEqual(auth.password, "")
            self.assertNotIn("test-secret-not-real", payload["content"])

    @patch("notifications.sms_utils.requests.post")
    def test_pending_201_is_success(self, post):
        post.return_value = _created(sms_status="pending")
        sent, error = send_clinic_sms("639171234567", "Hello")
        self.assertTrue(sent)
        self.assertEqual(error, "")

    @patch("notifications.sms_utils.requests.post")
    def test_invalid_phone_does_not_call_http(self, post):
        sent, error = send_clinic_sms("0281234567", "Hello")
        self.assertFalse(sent)
        self.assertEqual(error, "Invalid phone")
        post.assert_not_called()

    @patch("notifications.sms_utils.requests.post")
    def test_401_400_422_do_not_raise(self, post):
        for code in (401, 400, 422):
            failed = _created(status_code=code, reference="", sms_status="")
            failed.json = lambda code=code: {"error": f"HTTP {code}"}
            post.return_value = failed
            sent, error = send_clinic_sms("09171234567", "Hello")
            self.assertFalse(sent)
            self.assertTrue(error)


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class SmsEnabledSettingApiTests(TestCase):
    def setUp(self):
        from rest_framework.test import APIClient

        from users.models import User

        self.client = APIClient()
        ClinicSetting.objects.update_or_create(
            key="sms_enabled",
            defaults={"value": "false", "description": "test"},
        )
        self.admin = User.objects.create_superuser(
            email="sms-admin@test.com",
            password="TestPass123!",
            first_name="Sms",
            last_name="Admin",
        )
        self.patient = User.objects.create_user(
            email="sms-patient@test.com",
            password="TestPass123!",
            first_name="Sms",
            last_name="Patient",
        )

    def _auth(self, email):
        login = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.data)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

    def test_admin_with_settings_manage_can_turn_sms_on(self):
        self._auth("sms-admin@test.com")
        response = self.client.patch(
            "/api/settings/clinic/",
            [{"key": "sms_enabled", "value": "true"}],
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(ClinicSetting.objects.get(key="sms_enabled").value, "true")

    def test_unknown_users_cannot_patch(self):
        anonymous = self.client.patch(
            "/api/settings/clinic/",
            [{"key": "sms_enabled", "value": "true"}],
            format="json",
        )
        self.assertEqual(anonymous.status_code, 401)

        self._auth("sms-patient@test.com")
        patient = self.client.patch(
            "/api/settings/clinic/",
            [{"key": "sms_enabled", "value": "true"}],
            format="json",
        )
        self.assertEqual(patient.status_code, 403)
        self.assertEqual(ClinicSetting.objects.get(key="sms_enabled").value, "false")
