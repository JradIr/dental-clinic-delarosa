from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    PatientOrthodonticViewSet,
    PatientPrescriptionViewSet,
    PatientSurgicalViewSet,
    PatientTreatmentViewSet,
)

from .views_chart import StaffDentalChartView, StaffInformedConsentView

router = DefaultRouter()
router.register(
    r"(?P<patient_pk>[^/.]+)/treatments",
    PatientTreatmentViewSet,
    basename="patient-treatments",
)
router.register(
    r"(?P<patient_pk>[^/.]+)/orthodontic",
    PatientOrthodonticViewSet,
    basename="patient-orthodontic",
)
router.register(
    r"(?P<patient_pk>[^/.]+)/surgical",
    PatientSurgicalViewSet,
    basename="patient-surgical",
)
router.register(
    r"(?P<patient_pk>[^/.]+)/prescriptions",
    PatientPrescriptionViewSet,
    basename="patient-prescriptions",
)

urlpatterns = [
    path("", include(router.urls)),
    path(
        "<int:patient_pk>/dental-chart/",
        StaffDentalChartView.as_view(),
        name="patient-dental-chart",
    ),
    path(
        "<int:patient_pk>/informed-consent/",
        StaffInformedConsentView.as_view(),
        name="patient-informed-consent",
    ),
]
