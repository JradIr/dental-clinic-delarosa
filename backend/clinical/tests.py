from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from clinical.models import TreatmentRecord
from users.models import Role, User, UserRole


class TreatmentRecordAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="clinical-patient@test.com",
            password="TestPass123!",
            first_name="Clinical",
            last_name="Patient",
        )
        user_role = Role.objects.get(slug=Role.USER)
        UserRole.objects.create(user=cls.patient, role=user_role)

        cls.dentist = User.objects.create_user(
            email="clinical-dentist@test.com",
            password="TestPass123!",
            first_name="Dr",
            last_name="Smith",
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

    def test_create_treatment_with_paper_fields(self):
        self._login("clinical-dentist@test.com")
        response = self.client.post(
            f"/api/patients/{self.patient.id}/treatments/",
            {
                "procedure": "Filling",
                "title": "Filling",
                "treatment_date": "2026-07-01",
                "tooth_numbers": "14, 15",
                "amount_charged": "1500.00",
                "amount_paid": "750.00",
                "next_appointment_date": "2026-07-15",
                "notes": "Composite",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        record = TreatmentRecord.objects.get(pk=response.data["id"])
        self.assertEqual(record.procedure, "Filling")
        self.assertEqual(record.tooth_numbers, "14, 15")
        self.assertEqual(record.amount_charged, Decimal("1500.00"))
        self.assertEqual(record.dentist_id, self.dentist.id)
