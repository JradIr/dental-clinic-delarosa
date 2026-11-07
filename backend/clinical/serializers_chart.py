import base64
import uuid

from django.core.files.base import ContentFile
from rest_framework import serializers

from config.media_urls import absolute_media_url

from .dental_chart_data import TOOTH_LEGEND
from .models import DentalChart, InformedConsentRecord


class DentalChartSerializer(serializers.ModelSerializer):
    class Meta:
        model = DentalChart
        fields = [
            "tooth_markings",
            "periodontal",
            "occlusion",
            "appliances",
            "tmd",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]

    def validate_tooth_markings(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Tooth markings must be a tooth and a chart symbol.")
        allowed = set(TOOTH_LEGEND)
        unknown = sorted(
            str(code)
            for code in value.values()
            if code not in ("", None) and code not in allowed
        )
        if unknown:
            raise serializers.ValidationError(
                "Choose a chart symbol. These are not chart symbols: "
                + ", ".join(unknown)
                + "."
            )
        return value


class InformedConsentSerializer(serializers.ModelSerializer):
    patient_signature_url = serializers.SerializerMethodField()
    dentist_signature_url = serializers.SerializerMethodField()
    witnessed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = InformedConsentRecord
        fields = [
            "id",
            "signer_name",
            "guardian_name",
            "patient_signature_url",
            "dentist_signature_url",
            "witnessed_by_name",
            "signed_at",
        ]

    def get_patient_signature_url(self, obj):
        request = self.context.get("request")
        return absolute_media_url(request, obj.patient_signature)

    def get_dentist_signature_url(self, obj):
        request = self.context.get("request")
        return absolute_media_url(request, obj.dentist_signature)

    def get_witnessed_by_name(self, obj):
        if obj.witnessed_by:
            return obj.witnessed_by.full_name
        return None


class InformedConsentCreateSerializer(serializers.Serializer):
    signer_name = serializers.CharField(max_length=200)
    guardian_name = serializers.CharField(required=False, allow_blank=True, max_length=200)
    patient_signature = serializers.CharField()

    def validate_patient_signature(self, value):
        return _decode_signature(value, "patient_signature")


def _decode_signature(data_url, prefix):
    if not data_url:
        raise serializers.ValidationError("Signature is required.")
    if "," in data_url:
        _, encoded = data_url.split(",", 1)
    else:
        encoded = data_url
    try:
        raw = base64.b64decode(encoded)
    except Exception as exc:
        raise serializers.ValidationError("Invalid signature image.") from exc
    if len(raw) > 512 * 1024:
        raise serializers.ValidationError("Signature image is too large.")
    name = f"{prefix}-{uuid.uuid4().hex[:12]}.png"
    return ContentFile(raw, name=name)
