from django.db import migrations


def rename_archive_copy(apps, schema_editor):
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    ClinicPermission.objects.filter(codename="patients.delete").update(
        description="Deactivate patient accounts",
    )


def restore_archive_copy(apps, schema_editor):
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    ClinicPermission.objects.filter(codename="patients.delete").update(
        description="Archive patient records",
    )


class Migration(migrations.Migration):
    dependencies = [
        ("users", "0020_paper_forms"),
    ]

    operations = [
        migrations.RunPython(rename_archive_copy, restore_archive_copy),
    ]
