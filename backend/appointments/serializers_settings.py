from django.utils.text import slugify
from rest_framework import serializers

from .models import ClinicSetting, Procedure, ProcedurePackage
from .serializers import ProcedureSerializer

PROCEDURE_IN_USE_MESSAGE = (
    "This procedure is already used on an appointment, package, or braces plan. "
    "Deactivate it instead of removing it."
)


def unique_procedure_slug(name, exclude_pk=None):
    base = slugify(name) or "procedure"
    slug = base
    suffix = 2
    qs = Procedure.objects.all()
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug


def procedure_is_in_use(procedure):
    return (
        procedure.appointments.exists()
        or procedure.packages.exists()
        or procedure.braces_plans.exists()
    )


class ClinicSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClinicSetting
        fields = ["key", "value", "description", "updated_at"]
        read_only_fields = ["updated_at"]


class StaffProcedureSerializer(serializers.ModelSerializer):
    class Meta:
        model = Procedure
        fields = [
            "id",
            "name",
            "slug",
            "category",
            "duration_minutes",
            "price",
            "initial_payment",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "slug", "created_at"]

    def create(self, validated_data):
        validated_data.pop("slug", None)
        validated_data["slug"] = unique_procedure_slug(validated_data["name"])
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("slug", None)
        return super().update(instance, validated_data)


class StaffProcedurePackageSerializer(serializers.ModelSerializer):
    procedure_ids = serializers.PrimaryKeyRelatedField(
        queryset=Procedure.objects.all(),
        source="procedures",
        many=True,
        write_only=True,
    )
    procedures = ProcedureSerializer(many=True, read_only=True)
    total_duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = ProcedurePackage
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "procedure_ids",
            "procedures",
            "package_price",
            "total_duration_minutes",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "total_duration_minutes", "created_at"]

    def get_total_duration_minutes(self, obj):
        return obj.total_duration_minutes

    def create(self, validated_data):
        from django.utils.text import slugify

        if not validated_data.get("slug"):
            validated_data["slug"] = slugify(validated_data["name"])
        return super().create(validated_data)
