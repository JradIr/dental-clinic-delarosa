from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("billing", "0004_clinicpaymentconfig_paymentsubmission"),
    ]

    operations = [
        migrations.AddField(
            model_name="paymentsubmission",
            name="ocr_amount",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                help_text="Amount read from receipt OCR at submit time (staff comparison).",
                max_digits=10,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name="paymentsubmission",
            name="ocr_confidence",
            field=models.CharField(
                blank=True,
                default="",
                help_text="OCR confidence: high, medium, low, or none.",
                max_length=10,
            ),
        ),
    ]
