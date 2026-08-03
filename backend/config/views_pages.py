from django.conf import settings
from django.shortcuts import render


def home(request):
    """Simple branded landing for the API server root."""
    return render(
        request,
        "pages/home.html",
        {
            "frontend_url": getattr(settings, "FRONTEND_URL", "http://localhost:5173"),
        },
    )


def page_not_found(request, exception=None):
    return render(request, "404.html", status=404)


def server_error(request):
    return render(request, "500.html", status=500)
