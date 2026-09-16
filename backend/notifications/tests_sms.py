from django.test import SimpleTestCase, override_settings

from notifications.sms_utils import is_sms_configured, send_clinic_sms, to_ph_number


class PhoneNormalizeTests(SimpleTestCase):
    def test_local_eleven_digit(self):
        self.assertEqual(to_ph_number("09171234567"), "639171234567")

    def test_already_international(self):
        self.assertEqual(to_ph_number("639171234567"), "639171234567")

    def test_spaces_and_dashes(self):
        self.assertEqual(to_ph_number("0917 123 4567"), "639171234567")

    def test_invalid(self):
        self.assertEqual(to_ph_number(""), "")
        self.assertEqual(to_ph_number("123"), "")


class SendClinicSmsTests(SimpleTestCase):
    @override_settings(PHILSMS_API_TOKEN="")
    def test_skips_when_unconfigured(self):
        self.assertFalse(is_sms_configured())
        sent, error = send_clinic_sms("09171234567", "Hello")
        self.assertFalse(sent)
        self.assertEqual(error, "SMS not configured")
