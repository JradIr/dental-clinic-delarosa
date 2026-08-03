"""
URL configuration for config project.
"""
from django.contrib import admin
from django.conf import settings
from django.conf.urls.static import static
from django.urls import include, path, re_path
from django.views.static import serve

from .views_health import health_check
from .views_pages import home

admin.site.site_header = "Barnabas Dental"
admin.site.site_title = "Barnabas Admin"
admin.site.index_title = "Clinic administration"

urlpatterns = [
    path("", home, name="home"),
    path("api/health/", health_check, name="health-check"),
    path("admin/", admin.site.urls),
    path("api/users/", include("users.urls")),
    path("api/patients/", include("users.patient_urls")),
    path("api/appointments/", include("appointments.urls")),
    path("api/billing/", include("billing.urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/reports/", include("reports.urls")),
    path("api/audit-logs/", include("audit.urls")),
    path("api/settings/", include("appointments.settings_urls")),
]

handler404 = "config.views_pages.page_not_found"
handler500 = "config.views_pages.server_error"

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
else:
    urlpatterns += [
        re_path(
            r"^media/(?P<path>.*)$",
            serve,
            {"document_root": settings.MEDIA_ROOT},
        ),
    ]
