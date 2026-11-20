"""Pagination helpers for staff list endpoints."""


class PatientScopedListMixin:
    """Keep the normal page size even when filtering by patient_id."""

    def paginate_queryset(self, queryset):
        return super().paginate_queryset(queryset)
