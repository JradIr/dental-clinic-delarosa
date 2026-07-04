from rest_framework import serializers

from .models import OrthodonticRecord, PrescriptionRecord, SurgicalRecord, TreatmentRecord


class TreatmentRecordSerializer(serializers.ModelSerializer):
    dentist_name = serializers.SerializerMethodField()
    display_procedure = serializers.CharField(read_only=True)

    class Meta:
        model = TreatmentRecord
        fields = [
            "id",
            "title",
            "procedure",
            "display_procedure",
            "tooth_numbers",
            "notes",
            "treatment_date",
            "dentist",
            "dentist_name",
            "amount_charged",
            "amount_paid",
            "next_appointment_date",
            "billing_record",
            "created_by",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "created_at",
            "dentist_name",
            "display_procedure",
            "dentist",
        ]

    def get_dentist_name(self, obj):
        if obj.dentist:
            return obj.dentist.full_name
        return None

    def validate(self, attrs):
        procedure = attrs.get("procedure") or attrs.get("title")
        if procedure and not attrs.get("title"):
            attrs["title"] = procedure
        elif procedure and not attrs.get("procedure"):
            attrs["procedure"] = procedure

        patient_id = self.context.get("patient_id")
        billing_record = attrs.get("billing_record")
        if billing_record is not None and patient_id is not None:
            if billing_record.patient_id != int(patient_id):
                raise serializers.ValidationError(
                    {"billing_record": "Billing record must belong to this patient."}
                )

        return attrs


class OrthodonticRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrthodonticRecord
        fields = [
            "id",
            "phase",
            "progress_notes",
            "next_adjustment_date",
            "adjustment_interval_weeks",
            "updated_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_by", "created_at", "updated_at"]


class SurgicalRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = SurgicalRecord
        fields = [
            "id",
            "procedure_name",
            "notes",
            "surgery_date",
            "created_by",
            "created_at",
        ]
        read_only_fields = ["id", "created_by", "created_at"]


class PrescriptionRecordSerializer(serializers.ModelSerializer):
    prescribed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = PrescriptionRecord
        fields = [
            "id",
            "medication",
            "dosage",
            "instructions",
            "prescribed_date",
            "prescribed_by",
            "prescribed_by_name",
            "created_at",
        ]
        read_only_fields = ["id", "prescribed_by", "prescribed_by_name", "created_at"]

    def get_prescribed_by_name(self, obj):
        if obj.prescribed_by:
            return obj.prescribed_by.full_name
        return None
