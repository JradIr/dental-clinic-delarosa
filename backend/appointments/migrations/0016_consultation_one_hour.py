from django.db import migrations


def set_consultation_one_hour(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.filter(slug="consultation").update(duration_minutes=60)


def restore_consultation_half_hour(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.filter(slug="consultation").update(duration_minutes=30)


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0015_waitinglistentry_preferred_start_time"),
    ]

    operations = [
        migrations.RunPython(set_consultation_one_hour, restore_consultation_half_hour),
    ]
