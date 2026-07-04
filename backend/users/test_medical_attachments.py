from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import PatientMedicalAttachment, Role, User, UserRole


def _make_test_image(name="xray.png"):
    buffer = BytesIO()
    Image.new("RGB", (32, 32), color="blue").save(buffer, format="PNG")
    buffer.seek(0)
    return SimpleUploadedFile(name, buffer.read(), content_type="image/png")


class MedicalAttachmentAPITests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.patient = User.objects.create_user(
            email="medical-patient@test.com",
            password="TestPass123!",
            first_name="Med",
            last_name="Patient",
        )
        user_role = Role.objects.get(slug=Role.USER)
        UserRole.objects.create(user=cls.patient, role=user_role)

        cls.receptionist = User.objects.create_user(
            email="medical-staff@test.com",
            password="TestPass123!",
            first_name="Staff",
            last_name="User",
            is_staff=True,
        )
        receptionist_role = Role.objects.get(slug=Role.RECEPTIONIST)
        UserRole.objects.create(user=cls.receptionist, role=receptionist_role)

    def _login(self, email):
        response = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")

    def test_patient_upload_and_staff_list(self):
        self._login("medical-patient@test.com")
        upload = self.client.post(
            "/api/users/me/medical-attachments/",
            {"file": _make_test_image(), "caption": "Panoramic X-ray"},
            format="multipart",
        )
        self.assertEqual(upload.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PatientMedicalAttachment.objects.filter(patient=self.patient).count(), 1)

        self._login("medical-staff@test.com")
        listing = self.client.get(f"/api/patients/{self.patient.id}/medical-attachments/")
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        items = listing.data if isinstance(listing.data, list) else listing.data.get("results", listing.data)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["caption"], "Panoramic X-ray")

    def test_patient_can_delete_own_attachment(self):
        self._login("medical-patient@test.com")
        upload = self.client.post(
            "/api/users/me/medical-attachments/",
            {"file": _make_test_image()},
            format="multipart",
        )
        attachment_id = upload.data["id"]
        delete = self.client.delete(f"/api/users/me/medical-attachments/{attachment_id}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(PatientMedicalAttachment.objects.filter(pk=attachment_id).exists())
