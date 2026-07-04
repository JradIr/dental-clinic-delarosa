"""Pagination helpers for patient-scoped list endpoints."""


class PatientScopedListMixin:
    """Return full result sets when filtering by patient_id (patient detail pages)."""

    def paginate_queryset(self, queryset):
        if self.request.query_params.get("patient_id"):
            return None
        return super().paginate_queryset(queryset)
