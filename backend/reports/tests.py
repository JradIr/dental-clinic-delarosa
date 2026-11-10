from datetime import date
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from billing.models import BillingRecord
from reports.services import get_dashboard_stats, get_payment_details_report, get_period_report
from users.models import Role, User, UserRole


class ReportsServiceTests(TestCase):
    def test_revenue_by_payment_method_in_period_report(self):
        user = BillingRecord._meta.get_field("patient").related_model.objects.create_user(
            email="reports-patient@test.com",
            password="TestPass123!",
            first_name="Rep",
            last_name="Patient",
        )
        BillingRecord.objects.create(
            patient=user,
            description="Cash visit",
            total_amount=Decimal("500"),
            amount_paid=Decimal("500"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )
        BillingRecord.objects.create(
            patient=user,
            description="GCash visit",
            total_amount=Decimal("300"),
            amount_paid=Decimal("300"),
            payment_method=BillingRecord.PaymentMethod.GCASH,
        )

        today = timezone.localdate()
        report = get_period_report("daily", today, today)

        self.assertEqual(report["revenue_by_method"]["cash"], "500.00")
        self.assertEqual(report["revenue_by_method"]["gcash"], "300.00")
        self.assertNotIn("unknown", report["revenue_by_method"])
        self.assertIn("gcash_verifications", report)
        self.assertEqual(report["gcash_verifications"]["approved_count"], 0)

    def test_payment_details_grouped_by_method(self):
        user = BillingRecord._meta.get_field("patient").related_model.objects.create_user(
            email="details-patient@test.com",
            password="TestPass123!",
            first_name="Detail",
            last_name="Patient",
        )
        BillingRecord.objects.create(
            patient=user,
            description="Cash visit",
            total_amount=Decimal("500"),
            amount_paid=Decimal("500"),
            payment_method=BillingRecord.PaymentMethod.CASH,
        )
        BillingRecord.objects.create(
            patient=user,
            description="GCash visit",
            total_amount=Decimal("300"),
            amount_paid=Decimal("300"),
            payment_method=BillingRecord.PaymentMethod.GCASH,
        )
        BillingRecord.objects.create(
            patient=user,
            description="Unspecified visit",
            total_amount=Decimal("100"),
            amount_paid=Decimal("100"),
            payment_method="",
        )

        today = timezone.localdate()
        details = get_payment_details_report("daily", today, today)

        self.assertEqual(len(details["cash"]), 1)
        self.assertEqual(details["cash"][0]["amount"], "500.00")
        self.assertEqual(len(details["gcash"]), 1)
        self.assertEqual(len(details["other"]), 0)

    def test_dashboard_total_patients_includes_inactive_not_deleted(self):
        role = Role.objects.get(slug=Role.USER)
        active = User.objects.create_user(
            email="dash-active@test.com",
            password="TestPass123!",
            first_name="Active",
            last_name="Patient",
        )
        UserRole.objects.create(user=active, role=role)
        inactive = User.objects.create_user(
            email="dash-inactive@test.com",
            password="TestPass123!",
            first_name="Inactive",
            last_name="Patient",
            is_active=False,
        )
        UserRole.objects.create(user=inactive, role=role)
        deleted = User.objects.create_user(
            email="dash-deleted@test.com",
            password="TestPass123!",
            first_name="Deleted",
            last_name="Patient",
        )
        UserRole.objects.create(user=deleted, role=role)
        deleted.soft_delete()

        stats = get_dashboard_stats()
        expected_total = User.objects.filter(
            deleted_at__isnull=True,
            user_roles__role__slug=Role.USER,
        ).distinct().count()
        expected_active = User.objects.filter(
            deleted_at__isnull=True,
            is_active=True,
            user_roles__role__slug=Role.USER,
        ).distinct().count()
        self.assertEqual(stats["total_patients"], expected_total)
        self.assertEqual(stats["active_patients"], expected_active)
        self.assertGreater(stats["total_patients"], stats["active_patients"])
        self.assertIsNotNone(deleted.deleted_at)
