from django.urls import path

from .views import BillingRecordListView
from .views_down_payment import (
    DownPaymentApproveView,
    DownPaymentListCreateView,
    DownPaymentRejectView,
)
from .views_payment import (
    ClinicPaymentConfigView,
    ClinicPaymentQrUploadView,
    PatientPaymentSubmissionListCreateView,
    PayAtClinicView,
    PaymentInfoView,
    PaymentProofOcrView,
    StaffPaymentSubmissionApproveView,
    StaffPaymentSubmissionListView,
    StaffPaymentSubmissionRejectView,
)
from .views_staff import StaffBillingDetailView, StaffBillingListCreateView

app_name = "billing"

urlpatterns = [
    path("payment-info/", PaymentInfoView.as_view(), name="payment-info"),
    path(
        "payment-submissions/ocr/",
        PaymentProofOcrView.as_view(),
        name="payment-proof-ocr",
    ),
    path(
        "payment-submissions/",
        PatientPaymentSubmissionListCreateView.as_view(),
        name="payment-submissions",
    ),
    path(
        "staff/payment-config/",
        ClinicPaymentConfigView.as_view(),
        name="staff-payment-config",
    ),
    path(
        "staff/payment-config/qr/",
        ClinicPaymentQrUploadView.as_view(),
        name="staff-payment-qr",
    ),
    path(
        "staff/payment-submissions/",
        StaffPaymentSubmissionListView.as_view(),
        name="staff-payment-submissions",
    ),
    path(
        "staff/payment-submissions/<int:pk>/approve/",
        StaffPaymentSubmissionApproveView.as_view(),
        name="staff-payment-approve",
    ),
    path(
        "staff/payment-submissions/<int:pk>/reject/",
        StaffPaymentSubmissionRejectView.as_view(),
        name="staff-payment-reject",
    ),
    path("staff/down-payments/", DownPaymentListCreateView.as_view(), name="down-payments"),
    path(
        "staff/down-payments/<int:pk>/approve/",
        DownPaymentApproveView.as_view(),
        name="down-payment-approve",
    ),
    path(
        "staff/down-payments/<int:pk>/reject/",
        DownPaymentRejectView.as_view(),
        name="down-payment-reject",
    ),
    path("staff/", StaffBillingListCreateView.as_view(), name="staff-list-create"),
    path("staff/<int:pk>/", StaffBillingDetailView.as_view(), name="staff-detail"),
    path(
        "<int:pk>/pay-at-clinic/",
        PayAtClinicView.as_view(),
        name="pay-at-clinic",
    ),
    path("", BillingRecordListView.as_view(), name="list"),
]
