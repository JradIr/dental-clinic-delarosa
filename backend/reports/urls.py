from django.urls import path

from .views import DashboardStatsView, PaymentDetailsReportView, ReportsView

app_name = "reports"

urlpatterns = [
    path("dashboard/stats/", DashboardStatsView.as_view(), name="dashboard-stats"),
    path("payment-details/", PaymentDetailsReportView.as_view(), name="payment-details"),
    path("", ReportsView.as_view(), name="reports"),
]
