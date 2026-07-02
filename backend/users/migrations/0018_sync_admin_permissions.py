from django.db import migrations

from users.permission_data import PERMISSIONS


def sync_admin_permissions(apps, schema_editor):
    """Ensure the admin role has every permission in the catalog."""
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    Role = apps.get_model("users", "Role")
    RolePermission = apps.get_model("users", "RolePermission")

    try:
        admin_role = Role.objects.get(slug="admin")
    except Role.DoesNotExist:
        return

    for codename, name, module, action, description in PERMISSIONS:
        perm, _ = ClinicPermission.objects.get_or_create(
            codename=codename,
            defaults={
                "name": name,
                "module": module,
                "action": action,
                "description": description,
            },
        )
        RolePermission.objects.get_or_create(role=admin_role, permission=perm)


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("users", "0017_billing_verify_permission"),
    ]

    operations = [
        migrations.RunPython(sync_admin_permissions, noop),
    ]
