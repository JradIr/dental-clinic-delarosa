"""Chair times. Ordinary work is 1 hour. Braces/Orthodontics is 3 hours."""

ORDINARY_DURATION_MINUTES = 60
BRACES_DURATION_MINUTES = 180
SLOT_GRID_MINUTES = 60

BRACES_SLUG = "braces-orthodontics"
BRACES_NAME = "braces/orthodontics"


def is_braces_procedure(procedure) -> bool:
    slug = (getattr(procedure, "slug", "") or "").strip().lower()
    name = (getattr(procedure, "name", "") or "").strip().lower()
    compact = name.replace(" ", "")
    return slug == BRACES_SLUG or compact == BRACES_NAME


def scheduled_duration_minutes(procedure) -> int:
    if is_braces_procedure(procedure):
        return BRACES_DURATION_MINUTES
    return ORDINARY_DURATION_MINUTES
