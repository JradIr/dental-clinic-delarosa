from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.mixins import StaffPermissionMixin
from users.models import Role, User
from users.permissions import IsPatientUser

from .medical_attachment import validate_medical_attachment_file
from .models import PatientMedicalAttachment
from .serializers_medical import PatientMedicalAttachmentSerializer


def _patient_queryset(patient_id):
    return User.objects.filter(
        pk=patient_id,
        deleted_at__isnull=True,
        user_roles__role__slug=Role.USER,
    ).distinct()


class PatientMedicalAttachmentListCreateView(APIView):
    """Patient uploads and lists their own medical files."""

    permission_classes = [IsAuthenticated, IsPatientUser]

    def get(self, request):
        attachments = PatientMedicalAttachment.objects.filter(patient=request.user)
        serializer = PatientMedicalAttachmentSerializer(
            attachments, many=True, context={"request": request}
        )
        return Response(serializer.data)

    def post(self, request):
        uploaded = request.FILES.get("file")
        if not uploaded:
            return Response(
                {"file": ["No file was submitted."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_medical_attachment_file(uploaded)
        except DjangoValidationError as exc:
            return Response(
                {"file": exc.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        attachment = PatientMedicalAttachment.objects.create(
            patient=request.user,
            file=uploaded,
            caption=(request.data.get("caption") or "").strip(),
            original_filename=getattr(uploaded, "name", "") or "",
        )
        return Response(
            PatientMedicalAttachmentSerializer(attachment, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class PatientMedicalAttachmentDestroyView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def delete(self, request, pk):
        attachment = PatientMedicalAttachment.objects.filter(
            pk=pk, patient=request.user
        ).first()
        if not attachment:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if attachment.file:
            attachment.file.delete(save=False)
        attachment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StaffPatientMedicalAttachmentListView(StaffPermissionMixin, APIView):
    staff_permissions = {"GET": "patients.view"}

    def get(self, request, patient_pk):
        patient = _patient_queryset(patient_pk).first()
        if not patient:
            return Response({"detail": "Patient not found."}, status=status.HTTP_404_NOT_FOUND)
        attachments = PatientMedicalAttachment.objects.filter(patient=patient)
        serializer = PatientMedicalAttachmentSerializer(
            attachments, many=True, context={"request": request}
        )
        return Response(serializer.data)
