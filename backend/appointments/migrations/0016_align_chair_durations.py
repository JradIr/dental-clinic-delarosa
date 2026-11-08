from decimal import Decimal

from django.db import migrations

ORDINARY_MINUTES = 60
BRACES_MINUTES = 180
BRACES_SLUG = "braces-orthodontics"
CONSULTATION_SLUG = "consultation"


def _is_braces(slug, name):
    slug = (slug or "").strip().lower()
    compact = (name or "").strip().lower().replace(" ", "")
    return slug == BRACES_SLUG or compact == "braces/orthodontics"


def align_chair_durations(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    consultation = Procedure.objects.filter(slug=CONSULTATION_SLUG).first()
    if consultation is None:
        Procedure.objects.create(
            name="Consultation",
            slug=CONSULTATION_SLUG,
            category="minor",
            duration_minutes=ORDINARY_MINUTES,
            price=Decimal("500.00"),
            is_active=True,
        )
    else:
        consultation.name = "Consultation"
        consultation.category = consultation.category or "minor"
        consultation.is_active = True
        consultation.duration_minutes = ORDINARY_MINUTES
        consultation.save(
            update_fields=["name", "category", "is_active", "duration_minutes"]
        )

    for procedure in Procedure.objects.all():
        minutes = (
            BRACES_MINUTES
            if _is_braces(procedure.slug, procedure.name)
            else ORDINARY_MINUTES
        )
        if procedure.duration_minutes != minutes:
            procedure.duration_minutes = minutes
            procedure.save(update_fields=["duration_minutes"])


def restore_consultation_half_hour(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.filter(slug=CONSULTATION_SLUG).update(duration_minutes=30)


class Migration(migrations.Migration):
    dependencies = [
        ("appointments", "0015_waitinglistentry_preferred_start_time"),
    ]

    operations = [
        migrations.RunPython(align_chair_durations, restore_consultation_half_hour),
    ]
