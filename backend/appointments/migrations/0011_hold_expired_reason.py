from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("appointments", "0010_deploy_align_choices"),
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
                ],
                max_length=40,
            ),
        ),
    ]
