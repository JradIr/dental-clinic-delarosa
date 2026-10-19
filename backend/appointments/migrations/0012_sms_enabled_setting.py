from django.db import migrations

SMS_KEY = "sms_enabled"
SMS_VALUE = "false"
SMS_DESCRIPTION = (
    "When on, send UniSMS for confirmed visit, cancel, waiting-list, and 24h reminder. "
    "Off during beta. In-app and email still send."
)


def seed_sms_enabled(apps, schema_editor):
    ClinicSetting = apps.get_model("appointments", "ClinicSetting")
    ClinicSetting.objects.get_or_create(
        key=SMS_KEY,
        defaults={"value": SMS_VALUE, "description": SMS_DESCRIPTION},
    )


def unseed_sms_enabled(apps, schema_editor):
    ClinicSetting = apps.get_model("appointments", "ClinicSetting")
    ClinicSetting.objects.filter(key=SMS_KEY).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0011_hold_expired_reason"),
    ]

    operations = [
        migrations.RunPython(seed_sms_enabled, unseed_sms_enabled),
    ]
