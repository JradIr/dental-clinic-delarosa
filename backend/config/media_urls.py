"""Build absolute URLs for uploaded media (local /media or cloud CDN)."""


def absolute_media_url(request, file_field):
    """Return a browser-ready URL for a FileField/ImageField value."""
    if not file_field:
        return None
    url = file_field.url
    if url.startswith(("http://", "https://")):
        return url
    if request:
        return request.build_absolute_uri(url)
    return url
