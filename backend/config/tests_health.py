from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient


class HealthCheckTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_health_endpoint_returns_ok(self):
        response = self.client.get(reverse("health-check"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(response.data["database"], "ok")
        self.assertIn("media_storage", response.data)
        self.assertIn("ocr", response.data)
        self.assertIn("available", response.data["ocr"])
        self.assertIn(response.data.get("sms"), ("off", "configured"))
        self.assertIsInstance(response.data.get("sms_enabled"), bool)
