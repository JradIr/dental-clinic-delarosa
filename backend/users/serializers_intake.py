from rest_framework import serializers

from .models import PatientProfile
from .patient_intake_data import DEFAULT_MEDICAL_QUESTIONNAIRE

INTAKE_FIELD_NAMES = [
    "nickname",
    "religion",
    "nationality",
    "occupation",
    "dental_insurance",
    "office_no",
    "parent_guardian_name",
    "referral_source",
    "reason_for_consultation",
    "dental_history",
    "previous_physician",
    "last_dental_visit",
    "physician_name",
    "physician_specialty",
    "physician_office",
    "blood_type",
    "medical_questionnaire",
    "medical_conditions",
]


class PatientIntakeSerializer(serializers.ModelSerializer):
    class Meta:
        model = PatientProfile
        fields = INTAKE_FIELD_NAMES

    def to_representation(self, instance):
        data = super().to_representation(instance)
        questionnaire = data.get("medical_questionnaire") or {}
        merged = {**DEFAULT_MEDICAL_QUESTIONNAIRE, **questionnaire}
        data["medical_questionnaire"] = merged
        data["medical_conditions"] = data.get("medical_conditions") or []
        return data


def extract_intake_data(validated_data):
    intake = {}
    for field in INTAKE_FIELD_NAMES:
        if field in validated_data:
            intake[field] = validated_data.pop(field)
    nested = validated_data.pop("patient_intake", None)
    if nested:
        intake.update(nested)
    return intake
