# OWNER: B
"""Gemini Flash structured JSON text generation wrapper."""
from pydantic import BaseModel


def generate_json(
    prompt: str,
    schema: type[BaseModel],
    system: str | None = None,
) -> BaseModel | None:
    """Generate structured JSON matching schema using Gemini Flash, or None on fallback."""
    # TODO(B3)
    return None
