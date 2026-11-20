# OWNER: B
"""Gemini Flash structured JSON and plain text generation wrapper."""
import logging
from functools import lru_cache

from google import genai
from google.genai import types
from pydantic import BaseModel

from app.config import get_settings

logger = logging.getLogger(__name__)

_REQUEST_TIMEOUT_MS = 8000
_TEMPERATURE = 0.1


@lru_cache(maxsize=4)
def _get_client(api_key: str) -> genai.Client:
    """Create and cache a Gemini API client for the given API key."""
    return genai.Client(api_key=api_key)


def generate_json[T: BaseModel](
    prompt: str,
    schema: type[T],
    system: str | None = None,
) -> T | None:
    """Generate structured JSON matching schema using Gemini Flash, or None on failure."""
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    try:
        client = _get_client(settings.gemini_api_key)
        config = types.GenerateContentConfig(
            system_instruction=system,
            temperature=_TEMPERATURE,
            response_mime_type="application/json",
            response_schema=schema,
            http_options=types.HttpOptions(timeout=_REQUEST_TIMEOUT_MS),
        )
        response = client.models.generate_content(
            model=settings.gemini_text_model,
            contents=prompt,
            config=config,
        )
        parsed = getattr(response, "parsed", None)
        if isinstance(parsed, schema):
            return parsed
        if isinstance(parsed, dict):
            return schema.model_validate(parsed)
        text = getattr(response, "text", None)
        if text:
            return schema.model_validate_json(text)
        return None
    except Exception as exc:
        logger.warning("gemini_text.generate_json failed: %s", type(exc).__name__)
        return None


def generate_text(
    prompt: str,
    system: str | None = None,
    max_chars: int = 600,
) -> str | None:
    """Generate plain text using Gemini Flash, truncated to max_chars, or None on failure."""
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    try:
        client = _get_client(settings.gemini_api_key)
        config = types.GenerateContentConfig(
            system_instruction=system,
            temperature=_TEMPERATURE,
            http_options=types.HttpOptions(timeout=_REQUEST_TIMEOUT_MS),
        )
        response = client.models.generate_content(
            model=settings.gemini_text_model,
            contents=prompt,
            config=config,
        )
        text = getattr(response, "text", None)
        if not text:
            return None
        cleaned = text.strip()
        return cleaned[:max_chars] if max_chars > 0 else ""
    except Exception as exc:
        logger.warning("gemini_text.generate_text failed: %s", type(exc).__name__)
        return None
