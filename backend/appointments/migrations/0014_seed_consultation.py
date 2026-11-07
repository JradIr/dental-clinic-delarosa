from decimal import Decimal

from django.db import migrations

CONSULTATION_SLUG = "consultation"


def seed_consultation(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.get_or_create(
        slug=CONSULTATION_SLUG,
        defaults={
            "name": "Consultation",
            "category": "minor",
            "duration_minutes": 60,
            "price": Decimal("500.00"),
            "is_active": True,
        },
    )


def unseed_consultation(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    procedure = Procedure.objects.filter(slug=CONSULTATION_SLUG).first()
    if procedure is None:
        return
    if procedure.appointments.exists():
        return
    procedure.delete()


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0013_sms_enabled_description"),
    ]

    operations = [
        migrations.RunPython(seed_consultation, unseed_consultation),
    ]
