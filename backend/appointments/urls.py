from django.urls import path

from .views import (
    AppointmentCancelView,
    AppointmentChangeRequestView,
    AppointmentDetailView,
    BracesPlanListView,
    AppointmentListCreateView,
    AppointmentRescheduleView,
    AvailableSlotsView,
    ClinicClosureListView,
    ClinicInfoView,
    CompatibleSlotsView,
    ProcedureListView,
    ProcedurePackageListView,
    WaitingListLeaveView,
    WaitingListView,
)
from .views_staff import (
    StaffAppointmentCancelView,
    StaffAppointmentChangeRequestConfirmView,
    StaffAppointmentChangeRequestDeclineView,
    StaffAppointmentDetailView,
    StaffBracesPlanCancelView,
    StaffBracesPlanListView,
    StaffConfirmCashView,
    StaffAppointmentListCreateView,
    StaffAppointmentRescheduleView,
    StaffAvailableSlotsView,
    StaffNextAvailableSlotView,
    StaffClinicClosureView,
    StaffScheduleView,
    StaffWaitingListBookView,
    StaffWaitingListDeactivateView,
    StaffWaitingListView,
)

app_name = "appointments"

urlpatterns = [
    path("clinic-info/", ClinicInfoView.as_view(), name="clinic-info"),
    path("closures/", ClinicClosureListView.as_view(), name="clinic-closures"),
    path("procedures/", ProcedureListView.as_view(), name="procedures"),
    path("procedure-packages/", ProcedurePackageListView.as_view(), name="procedure-packages"),
    path("slots/", AvailableSlotsView.as_view(), name="slots"),
    path("slots/compatible/", CompatibleSlotsView.as_view(), name="slots-compatible"),
    # Staff routes (must precede <int:pk>/ patterns)
    path("staff/braces-plans/", StaffBracesPlanListView.as_view(), name="staff-braces-plans"),
    path(
        "staff/braces-plans/<int:pk>/cancel/",
        StaffBracesPlanCancelView.as_view(),
        name="staff-braces-plan-cancel",
    ),
    path("staff/schedule/", StaffScheduleView.as_view(), name="staff-schedule"),
    path("staff/closures/", StaffClinicClosureView.as_view(), name="staff-closures"),
    path(
        "staff/closures/<str:closed_date>/",
        StaffClinicClosureView.as_view(),
        name="staff-closure-detail",
    ),
    path("staff/slots/", StaffAvailableSlotsView.as_view(), name="staff-slots"),
    path(
        "staff/next-available-slot/",
        StaffNextAvailableSlotView.as_view(),
        name="staff-next-available-slot",
    ),
    path("staff/", StaffAppointmentListCreateView.as_view(), name="staff-list-create"),
    path("staff/<int:pk>/", StaffAppointmentDetailView.as_view(), name="staff-detail"),
    path("staff/<int:pk>/cancel/", StaffAppointmentCancelView.as_view(), name="staff-cancel"),
    path(
        "staff/<int:pk>/change-request/confirm/",
        StaffAppointmentChangeRequestConfirmView.as_view(),
        name="staff-change-request-confirm",
    ),
    path(
        "staff/<int:pk>/change-request/decline/",
        StaffAppointmentChangeRequestDeclineView.as_view(),
        name="staff-change-request-decline",
    ),
    path(
        "staff/<int:pk>/confirm-cash/",
        StaffConfirmCashView.as_view(),
        name="staff-confirm-cash",
    ),
    path(
        "staff/<int:pk>/reschedule/",
        StaffAppointmentRescheduleView.as_view(),
        name="staff-reschedule",
    ),
    path("waiting-list/staff/", StaffWaitingListView.as_view(), name="staff-waiting-list"),
    path(
        "waiting-list/staff/<int:pk>/book/",
        StaffWaitingListBookView.as_view(),
        name="staff-waiting-list-book",
    ),
    path(
        "waiting-list/staff/<int:pk>/deactivate/",
        StaffWaitingListDeactivateView.as_view(),
        name="staff-waiting-list-deactivate",
    ),
    # Patient routes
    path("braces-plans/", BracesPlanListView.as_view(), name="braces-plans"),
    path("", AppointmentListCreateView.as_view(), name="list-create"),
    path("<int:pk>/", AppointmentDetailView.as_view(), name="detail"),
    path("<int:pk>/cancel/", AppointmentCancelView.as_view(), name="cancel"),
    path("<int:pk>/reschedule/", AppointmentRescheduleView.as_view(), name="reschedule"),
    path(
        "<int:pk>/change-request/",
        AppointmentChangeRequestView.as_view(),
        name="change-request",
    ),
    path("waiting-list/", WaitingListView.as_view(), name="waiting-list"),
    path("waiting-list/<int:pk>/leave/", WaitingListLeaveView.as_view(), name="waiting-list-leave"),
]
