from datetime import date, time
from decimal import Decimal

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from appointments.models import Appointment, BracesPlan, Procedure, ProcedurePackage
from appointments.serializers_settings import PROCEDURE_IN_USE_MESSAGE
from users.models import Role, User, UserRole


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class StaffProcedureSettingsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="proc-admin@test.com",
            password="TestPass123!",
            first_name="Proc",
            last_name="Admin",
        )
        UserRole.objects.create(user=cls.admin, role=Role.objects.get(slug=Role.ADMIN))
        cls.patient = User.objects.create_user(
            email="proc-patient@test.com",
            password="TestPass123!",
            first_name="Proc",
            last_name="Patient",
        )
        UserRole.objects.create(user=cls.patient, role=Role.objects.get(slug=Role.USER))

    def setUp(self):
        self.client.force_authenticate(user=self.admin)

    def test_create_generates_slug_from_name_and_ignores_posted_slug(self):
        response = self.client.post(
            "/api/settings/procedures/",
            {
                "name": "Whitening Gel",
                "slug": "hacked-slug",
                "category": "minor",
                "duration_minutes": 30,
                "price": "800.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["slug"], "whitening-gel")
        self.assertNotEqual(response.data["slug"], "hacked-slug")

    def test_rename_does_not_change_existing_slug(self):
        created = self.client.post(
            "/api/settings/procedures/",
            {
                "name": "Old Name",
                "category": "minor",
                "duration_minutes": 30,
                "price": "100.00",
            },
            format="json",
        )
        pk = created.data["id"]
        original_slug = created.data["slug"]
        updated = self.client.patch(
            f"/api/settings/procedures/{pk}/",
            {"name": "New Name", "slug": "should-not-apply"},
            format="json",
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK, updated.data)
        self.assertEqual(updated.data["name"], "New Name")
        self.assertEqual(updated.data["slug"], original_slug)

    def test_deactivate_and_reactivate_use_active_flag(self):
        created = self.client.post(
            "/api/settings/procedures/",
            {
                "name": "Temp Polish",
                "category": "minor",
                "duration_minutes": 20,
                "price": "200.00",
            },
            format="json",
        )
        pk = created.data["id"]
        off = self.client.patch(
            f"/api/settings/procedures/{pk}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(off.status_code, status.HTTP_200_OK)
        self.assertFalse(off.data["is_active"])
        on = self.client.patch(
            f"/api/settings/procedures/{pk}/",
            {"is_active": True},
            format="json",
        )
        self.assertTrue(on.data["is_active"])

    def test_delete_unused_procedure(self):
        created = self.client.post(
            "/api/settings/procedures/",
            {
                "name": "Unused Rinse",
                "category": "minor",
                "duration_minutes": 15,
                "price": "50.00",
            },
            format="json",
        )
        pk = created.data["id"]
        deleted = self.client.delete(f"/api/settings/procedures/{pk}/")
        self.assertEqual(deleted.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Procedure.objects.filter(pk=pk).exists())

    def test_delete_used_on_appointment_is_blocked(self):
        procedure = Procedure.objects.create(
            name="Used Cleaning",
            slug="used-cleaning-test",
            category="minor",
            duration_minutes=30,
            price=Decimal("500.00"),
        )
        appt = Appointment.objects.create(
            patient=self.patient,
            appointment_date=date(2026, 12, 1),
            start_time=time(9, 0),
            end_time=time(9, 30),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=30,
            total_amount=Decimal("500.00"),
        )
        appt.procedures.add(procedure)
        response = self.client.delete(f"/api/settings/procedures/{procedure.id}/")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn(PROCEDURE_IN_USE_MESSAGE, str(response.data))
        self.assertTrue(Procedure.objects.filter(pk=procedure.id).exists())

    def test_delete_used_on_package_is_blocked(self):
        procedure = Procedure.objects.create(
            name="Package Item",
            slug="package-item-test",
            category="minor",
            duration_minutes=30,
            price=Decimal("400.00"),
        )
        package = ProcedurePackage.objects.create(
            name="Test Pack",
            slug="test-pack-proc",
            package_price=Decimal("400.00"),
        )
        package.procedures.add(procedure)
        response = self.client.delete(f"/api/settings/procedures/{procedure.id}/")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Procedure.objects.filter(pk=procedure.id).exists())

    def test_delete_used_on_braces_plan_is_blocked(self):
        procedure = Procedure.objects.create(
            name="Braces Used",
            slug="braces-used-test",
            category="orthodontic",
            duration_minutes=45,
            price=Decimal("50000.00"),
        )
        first = Appointment.objects.create(
            patient=self.patient,
            appointment_date=date(2026, 12, 2),
            start_time=time(10, 0),
            end_time=time(10, 45),
            status=Appointment.Status.CONFIRMED,
            total_duration_minutes=45,
            total_amount=Decimal("5000.00"),
        )
        BracesPlan.objects.create(
            patient=self.patient,
            procedure=procedure,
            first_appointment=first,
            orthodontics_price=Decimal("50000.00"),
            initial_payment=Decimal("5000.00"),
        )
        response = self.client.delete(f"/api/settings/procedures/{procedure.id}/")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Procedure.objects.filter(pk=procedure.id).exists())
