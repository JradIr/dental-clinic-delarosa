from django.test import SimpleTestCase

from users.phone_utils import (
    PH_MOBILE_ERROR,
    PH_MOBILE_LENGTH_ERROR,
    normalize_ph_mobile,
    validate_ph_mobile,
)


class NormalizePhMobileTests(SimpleTestCase):
    def test_local_09(self):
        self.assertEqual(normalize_ph_mobile("09171234567"), "09171234567")

    def test_spaces(self):
        self.assertEqual(normalize_ph_mobile("0917 123 4567"), "09171234567")

    def test_plus_63(self):
        self.assertEqual(normalize_ph_mobile("+639171234567"), "09171234567")

    def test_63_without_plus(self):
        self.assertEqual(normalize_ph_mobile("639171234567"), "09171234567")

    def test_blank(self):
        self.assertEqual(normalize_ph_mobile(""), "")
        self.assertEqual(normalize_ph_mobile("   "), "")

    def test_rejects_short(self):
        with self.assertRaises(ValueError) as ctx:
            normalize_ph_mobile("123")
        self.assertEqual(str(ctx.exception), PH_MOBILE_ERROR)

    def test_rejects_bare_10_digit(self):
        with self.assertRaises(ValueError):
            normalize_ph_mobile("9171234567")

    def test_rejects_us_style(self):
        with self.assertRaises(ValueError) as ctx:
            normalize_ph_mobile("+15551234567")
        self.assertEqual(str(ctx.exception), PH_MOBILE_ERROR)

    def test_rejects_local_extra_digit(self):
        with self.assertRaises(ValueError) as ctx:
            normalize_ph_mobile("091712345678")
        self.assertEqual(str(ctx.exception), PH_MOBILE_LENGTH_ERROR)

    def test_rejects_more_than_12_digits(self):
        with self.assertRaises(ValueError) as ctx:
            normalize_ph_mobile("+6391712345678")
        self.assertEqual(str(ctx.exception), PH_MOBILE_LENGTH_ERROR)


class ValidatePhMobileTests(SimpleTestCase):
    def test_required_blank(self):
        with self.assertRaises(ValueError) as ctx:
            validate_ph_mobile("", required=True)
        self.assertEqual(str(ctx.exception), "Phone is required.")

    def test_optional_blank(self):
        self.assertEqual(validate_ph_mobile("", required=False), "")

    def test_required_valid(self):
        self.assertEqual(validate_ph_mobile("+63 917 123 4567", required=True), "09171234567")
