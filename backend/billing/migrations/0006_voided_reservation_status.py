from django.db import migrations, models
from django.db.models import Q


def mark_voided_reservations(apps, schema_editor):
    BillingRecord = apps.get_model("billing", "BillingRecord")
    BillingRecord.objects.filter(total_amount=0, amount_paid=0).filter(
        Q(description__icontains="Cancelled — reservation released")
        | Q(description__icontains="Cancelled - reservation released")
        | Q(description__icontains="Cancelled — no cancellation fee")
        | Q(description__icontains="Cancelled - no cancellation fee")
    ).update(payment_status="void")


def restore_voided_as_paid(apps, schema_editor):
    BillingRecord = apps.get_model("billing", "BillingRecord")
    BillingRecord.objects.filter(payment_status="void").update(payment_status="paid")


class Migration(migrations.Migration):

    dependencies = [
        ("billing", "0005_paymentsubmission_ocr_fields"),
    ]

    operations = [
        migrations.AlterField(
            model_name="billingrecord",
            name="payment_status",
            field=models.CharField(
                choices=[
                    ("unpaid", "Unpaid"),
                    ("partial", "Partial"),
                    ("paid", "Paid"),
                    ("void", "Cancelled"),
                ],
                default="unpaid",
                max_length=20,
            ),
        ),
        migrations.RunPython(mark_voided_reservations, restore_voided_as_paid),
    ]
