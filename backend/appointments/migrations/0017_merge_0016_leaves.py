from django.db import migrations


class Migration(migrations.Migration):
    """Join the three 0016 leaves so migrate has a single graph tip."""

    dependencies = [
        ("appointments", "0016_align_chair_durations"),
        ("appointments", "0016_braces_monthly_plan"),
        ("appointments", "0016_consultation_one_hour"),
    ]

    operations = []
