from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0014_seed_consultation"),
    ]

    operations = [
        migrations.AddField(
            model_name="waitinglistentry",
            name="preferred_start_time",
            field=models.TimeField(blank=True, null=True),
        ),
    ]
