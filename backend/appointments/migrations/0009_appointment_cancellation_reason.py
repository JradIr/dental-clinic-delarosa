from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("appointments", "0008_procedurepackage_waitinglist_suggested"),
    ]

    operations = [
        migrations.AddField(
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
                ],
                max_length=40,
            ),
        ),
        migrations.AddField(
            model_name="appointment",
            name="cancellation_details",
            field=models.TextField(blank=True),
        ),
    ]
