"""Shared validation helpers for the Dark Pattern Destroyer backend."""
from urllib.parse import urlparse

ALLOWED_SEVERITIES = {"CRITICAL", "HIGH", "MEDIUM", "LOW"}
MAX_URL_LENGTH = 2048
MAX_DESCRIPTION_LENGTH = 2000
MAX_HTML_CONTEXT_LENGTH = 50000
MAX_SCREENSHOT_BYTES = 2 * 1024 * 1024


def is_http_url(value: object) -> bool:
    if not isinstance(value, str) or not value or len(value) > MAX_URL_LENGTH:
        return False
    try:
        parsed = urlparse(value)
    except ValueError:
        return False
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def normalize_severity(value: object) -> str:
    text = str(value or "").strip().upper()
    return text if text in ALLOWED_SEVERITIES else "MEDIUM"
