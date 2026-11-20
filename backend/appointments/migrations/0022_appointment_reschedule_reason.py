from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("appointments", "0021_appointment_change_request"),
    ]

    operations = [
        migrations.AddField(
            model_name="appointment",
            name="reschedule_reason",
            field=models.CharField(
                blank=True,
                choices=[
                    ("schedule_conflict", "Schedule conflict"),
                    ("no_longer_needed", "No longer need treatment"),
                    ("financial", "Financial reasons"),
                    ("other_clinic", "Found another clinic"),
                    ("health_emergency", "Health / emergency"),
                    ("other", "Other"),
                ],
                max_length=40,
            ),
        ),
        migrations.AddField(
            model_name="appointment",
            name="reschedule_details",
            field=models.TextField(blank=True),
        ),
    ]
