from django.db import migrations

SMS_KEY = "sms_enabled"
SMS_DESCRIPTION = (
    "When enabled, patients with a Philippine mobile number receive a text for confirmed "
    "visits, cancellations, waiting-list openings, and 24-hour reminders. In-app "
    "notifications and email continue whether this setting is on or off."
)


def update_sms_description(apps, schema_editor):
    ClinicSetting = apps.get_model("appointments", "ClinicSetting")
    ClinicSetting.objects.filter(key=SMS_KEY).update(description=SMS_DESCRIPTION)


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0012_sms_enabled_setting"),
    ]

    operations = [
        migrations.RunPython(update_sms_description, noop),
    ]
