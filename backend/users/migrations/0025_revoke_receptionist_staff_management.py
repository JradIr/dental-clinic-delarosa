from django.db import migrations

REVOKE_CODENAMES = [
    "users.view",
    "users.create",
    "users.update",
    "users.delete",
    "roles.view",
]


def revoke_receptionist_staff_management(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    RolePermission = apps.get_model("users", "RolePermission")

    role = Role.objects.filter(slug="receptionist").first()
    if role is None:
        return

    permissions = ClinicPermission.objects.filter(codename__in=REVOKE_CODENAMES)
    RolePermission.objects.filter(role=role, permission__in=permissions).delete()


def grant_receptionist_staff_management(apps, schema_editor):
    Role = apps.get_model("users", "Role")
    ClinicPermission = apps.get_model("users", "ClinicPermission")
    RolePermission = apps.get_model("users", "RolePermission")

    role = Role.objects.filter(slug="receptionist").first()
    if role is None:
        return

    for codename in REVOKE_CODENAMES:
        permission = ClinicPermission.objects.filter(codename=codename).first()
        if permission:
            RolePermission.objects.get_or_create(role=role, permission=permission)


class Migration(migrations.Migration):
    dependencies = [
        ("users", "0024_user_login_lockout"),
    ]

    operations = [
        migrations.RunPython(
            revoke_receptionist_staff_management,
            grant_receptionist_staff_management,
        ),
    ]
