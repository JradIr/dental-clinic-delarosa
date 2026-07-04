from rest_framework import serializers

from config.media_urls import absolute_media_url

from .models import PatientMedicalAttachment


class PatientMedicalAttachmentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    is_pdf = serializers.SerializerMethodField()

    class Meta:
        model = PatientMedicalAttachment
        fields = [
            "id",
            "caption",
            "original_filename",
            "file_url",
            "is_pdf",
            "created_at",
        ]
        read_only_fields = fields

    def get_file_url(self, obj):
        request = self.context.get("request")
        return absolute_media_url(request, obj.file)

    def get_is_pdf(self, obj):
        name = obj.original_filename or getattr(obj.file, "name", "")
        return name.lower().endswith(".pdf")
