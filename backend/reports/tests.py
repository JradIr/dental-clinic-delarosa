from datetime import date
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from billing.models import BillingRecord
from reports.services import get_payment_details_report, get_period_report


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
