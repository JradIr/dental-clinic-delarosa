from django.db import migrations


def skip_sundays(apps, schema_editor):
    from appointments.braces_schedule import skip_saved_sunday_braces_visits

    skip_saved_sunday_braces_visits()


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("appointments", "0019_clinic_closure"),
    ]

    operations = [
        migrations.RunPython(skip_sundays, noop),
    ]
