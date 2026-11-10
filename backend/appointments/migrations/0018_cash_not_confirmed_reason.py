from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("appointments", "0017_merge_0016_leaves"),
    ]

    operations = [
        migrations.AlterField(
            model_name="appointment",
            name="cancellation_reason",
            field=models.CharField(
                blank=True,
                choices=[
                    ("schedule_conflict", "Schedule conflict"),
                    ("no_longer_needed", "No longer need treatment"),
                    ("financial", "Financial reasons"),
                    ("other_clinic", "Found another clinic"),
                    ("health_emergency", "Health / emergency"),
                    ("other", "Other"),
                    ("hold_expired", "Expired — not paid in time"),
                    (
                        "cash_not_confirmed",
                        "Cash was not confirmed before the visit",
                    ),
                ],
                max_length=40,
            ),
        ),
    ]
