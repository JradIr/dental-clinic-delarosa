from datetime import date
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from billing.models import BillingRecord
from reports.services import get_period_report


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
        self.assertIn("gcash_verifications", report)
        self.assertEqual(report["gcash_verifications"]["approved_count"], 0)
