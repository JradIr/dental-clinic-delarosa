from decimal import Decimal

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def set_braces_initial_payment(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.filter(slug="braces-orthodontics").update(
        initial_payment=Decimal("5000.00")
    )


def clear_braces_initial_payment(apps, schema_editor):
    Procedure = apps.get_model("appointments", "Procedure")
    Procedure.objects.filter(slug="braces-orthodontics").update(initial_payment=None)


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("appointments", "0015_waitinglistentry_preferred_start_time"),
    ]

    operations = [
        migrations.AddField(
            model_name="procedure",
            name="initial_payment",
            field=models.DecimalField(
                blank=True,
                decimal_places=2,
                max_digits=10,
                null=True,
            ),
        ),
        migrations.AddField(
            model_name="appointment",
            name="series_role",
            field=models.CharField(blank=True, default="", max_length=20),
        ),
        migrations.CreateModel(
            name="BracesPlan",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "orthodontics_price",
                    models.DecimalField(decimal_places=2, max_digits=10),
                ),
                (
                    "initial_payment",
                    models.DecimalField(decimal_places=2, max_digits=10),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "first_appointment",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="braces_plan",
                        to="appointments.appointment",
                    ),
                ),
                (
                    "patient",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="braces_plans",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "procedure",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="braces_plans",
                        to="appointments.procedure",
                    ),
                ),
            ],
            options={
                "db_table": "braces_plans",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="BracesPlanVisit",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("month_offset", models.PositiveIntegerField()),
                ("visit_date", models.DateField(blank=True, null=True)),
                (
                    "status",
                    models.CharField(
                        choices=[("booked", "Booked"), ("skipped", "Skipped")],
                        max_length=20,
                    ),
                ),
                ("skip_reason", models.CharField(blank=True, max_length=255)),
                (
                    "appointment",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="braces_plan_visits",
                        to="appointments.appointment",
                    ),
                ),
                (
                    "plan",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="visits",
                        to="appointments.bracesplan",
                    ),
                ),
            ],
            options={
                "db_table": "braces_plan_visits",
                "ordering": ["month_offset"],
            },
        ),
        migrations.AddConstraint(
            model_name="bracesplanvisit",
            constraint=models.UniqueConstraint(
                fields=("plan", "month_offset"),
                name="braces_plan_visit_month",
            ),
        ),
        migrations.RunPython(set_braces_initial_payment, clear_braces_initial_payment),
    ]
