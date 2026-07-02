from decimal import Decimal

from django.db import migrations


PERMISSION = (
    "billing.verify",
    "Verify GCash payments",
    "billing",
    "verify",
    "Approve or reject patient GCash payment proofs",
)


def seed_billing_verify_permission(apps, schema_editor):
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    Role = apps.get_model("users", "Role")
    RolePermission = apps.get_model("users", "RolePermission")

    perm, _ = ClinicPermission.objects.get_or_create(
        codename=PERMISSION[0],
        defaults={
            "name": PERMISSION[1],
            "module": PERMISSION[2],
            "action": PERMISSION[3],
            "description": PERMISSION[4],
        },
    )

    for slug in ("admin", "receptionist"):
        try:
            role = Role.objects.get(slug=slug)
        except Role.DoesNotExist:
            continue
        RolePermission.objects.get_or_create(role=role, permission=perm)


def unseed_billing_verify_permission(apps, schema_editor):
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    ClinicPermission.objects.filter(codename=PERMISSION[0]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("users", "0016_receptionist_staff_management"),
        ("billing", "0004_clinicpaymentconfig_paymentsubmission"),
    ]

    operations = [
        migrations.RunPython(seed_billing_verify_permission, unseed_billing_verify_permission),
    ]
