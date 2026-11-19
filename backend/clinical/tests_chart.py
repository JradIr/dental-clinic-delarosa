import base64

from rest_framework import status
from rest_framework.test import APITestCase

from clinical.models import DentalChart, InformedConsentRecord
from users.models import Role, User, UserRole


def _tiny_png_data_url():
    # 1x1 PNG
    b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
    return f"data:image/png;base64,{b64}"


class DentalChartAndConsentTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="chart-patient@test.com",
            password="TestPass123!",
            first_name="Chart",
            last_name="Patient",
        )
        user_role = Role.objects.get(slug=Role.USER)
        UserRole.objects.create(user=cls.patient, role=user_role)

        cls.dentist = User.objects.create_user(
            email="chart-dentist@test.com",
            password="TestPass123!",
            first_name="Dr",
            last_name="Chart",
            is_staff=True,
        )
        dentist_role = Role.objects.get(slug=Role.DENTIST)
        UserRole.objects.create(user=cls.dentist, role=dentist_role)

    def _login(self, email):
        response = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def test_staff_updates_dental_chart(self):
        self._login("chart-dentist@test.com")
        response = self.client.patch(
            f"/api/patients/{self.patient.id}/dental-chart/",
            {"tooth_markings": {"11": "D", "12": "Am"}, "periodontal": {"gingivitis": True}},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        chart = DentalChart.objects.get(patient=self.patient)
        self.assertEqual(chart.tooth_markings["11"], "D")

    def test_paper_chart_symbols_are_accepted(self):
        self._login("chart-dentist@test.com")
        response = self.client.patch(
            f"/api/patients/{self.patient.id}/dental-chart/",
            {
                "tooth_markings": {
                    "11": "Sp",
                    "12": "Co",
                    "13": "JC",
                    "14": "Att",
                    "15": "In",
                    "16": "S",
                    "17": "Pon",
                    "18": "Rm",
                    "21": "P",
                    "22": "Am",
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        chart = DentalChart.objects.get(patient=self.patient)
        self.assertEqual(chart.tooth_markings["17"], "Pon")
        self.assertEqual(chart.tooth_markings["21"], "P")

    def test_unknown_tooth_symbol_is_rejected(self):
        self._login("chart-dentist@test.com")
        response = self.client.patch(
            f"/api/patients/{self.patient.id}/dental-chart/",
            {"tooth_markings": {"11": "ZZZ"}},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("tooth_markings", response.data)
        chart = DentalChart.objects.get(patient=self.patient)
        self.assertNotIn("11", chart.tooth_markings)

    def test_patient_signs_informed_consent(self):
        self._login("chart-patient@test.com")
        response = self.client.post(
            "/api/users/me/informed-consent/",
            {
                "signer_name": "Chart Patient",
                "patient_signature": _tiny_png_data_url(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(InformedConsentRecord.objects.filter(patient=self.patient).count(), 1)

        duplicate = self.client.post(
            "/api/users/me/informed-consent/",
            {
                "signer_name": "Chart Patient",
                "patient_signature": _tiny_png_data_url(),
            },
            format="json",
        )
        self.assertEqual(duplicate.status_code, status.HTTP_400_BAD_REQUEST)

        self._login("chart-dentist@test.com")
        staff_view = self.client.get(f"/api/patients/{self.patient.id}/informed-consent/")
        self.assertEqual(staff_view.status_code, status.HTTP_200_OK)
        self.assertEqual(staff_view.data["signer_name"], "Chart Patient")
