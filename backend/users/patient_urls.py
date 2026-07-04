from django.urls import include, path
from rest_framework.routers import DefaultRouter

from users.views_medical import StaffPatientMedicalAttachmentListView

from .patient_views import PatientViewSet

app_name = "patients"

router = DefaultRouter()
router.register("", PatientViewSet, basename="patient")

urlpatterns = [
    path("", include(router.urls)),
    path(
        "<int:patient_pk>/medical-attachments/",
        StaffPatientMedicalAttachmentListView.as_view(),
        name="patient-medical-attachments",
    ),
    path("", include("clinical.urls")),
]
