from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from appointments.mixins import StaffPermissionMixin
from users.models import Role, User
from users.permissions import IsPatientUser

from .models import DentalChart, InformedConsentRecord
from .serializers_chart import (
    DentalChartSerializer,
    InformedConsentCreateSerializer,
    InformedConsentSerializer,
)


def _patient_queryset(patient_id):
    return User.objects.filter(
        pk=patient_id,
        deleted_at__isnull=True,
        user_roles__role__slug=Role.USER,
    ).distinct()


class StaffDentalChartView(StaffPermissionMixin, APIView):
    staff_permissions = {
        "GET": "treatments.view",
        "PATCH": "treatments.update",
        "PUT": "treatments.update",
    }

    def get(self, request, patient_pk):
        patient = _patient_queryset(patient_pk).first()
        if not patient:
            return Response({"detail": "Patient not found."}, status=status.HTTP_404_NOT_FOUND)
        chart, _ = DentalChart.objects.get_or_create(patient=patient)
        return Response(DentalChartSerializer(chart).data)

    def patch(self, request, patient_pk):
        patient = _patient_queryset(patient_pk).first()
        if not patient:
            return Response({"detail": "Patient not found."}, status=status.HTTP_404_NOT_FOUND)
        chart, _ = DentalChart.objects.get_or_create(patient=patient)
        serializer = DentalChartSerializer(chart, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_by=request.user)
        return Response(DentalChartSerializer(chart).data)


class PatientInformedConsentView(APIView):
    permission_classes = [IsAuthenticated, IsPatientUser]

    def get(self, request):
        record = (
            InformedConsentRecord.objects.filter(patient=request.user)
            .select_related("witnessed_by")
            .first()
        )
        if not record:
            return Response(None)
        return Response(
            InformedConsentSerializer(record, context={"request": request}).data
        )

    def post(self, request):
        if InformedConsentRecord.objects.filter(patient=request.user).exists():
            return Response(
                {"detail": "Informed consent has already been signed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = InformedConsentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        record = InformedConsentRecord.objects.create(
            patient=request.user,
            signer_name=data["signer_name"],
            guardian_name=data.get("guardian_name", ""),
            patient_signature=data["patient_signature"],
        )
        return Response(
            InformedConsentSerializer(record, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class StaffInformedConsentView(StaffPermissionMixin, generics.ListAPIView):
    serializer_class = InformedConsentSerializer
    staff_permissions = {"GET": "patients.view"}

    def get_queryset(self):
        patient = _patient_queryset(self.kwargs["patient_pk"]).first()
        if not patient:
            return InformedConsentRecord.objects.none()
        return InformedConsentRecord.objects.filter(patient=patient).select_related(
            "witnessed_by"
        )

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        record = queryset.first()
        if not record:
            return Response(None)
        serializer = self.get_serializer(record)
        return Response(serializer.data)
