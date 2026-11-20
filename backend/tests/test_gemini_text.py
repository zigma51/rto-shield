# OWNER: B
"""Unit tests for Gemini Flash text and structured JSON helper (no network)."""
from app.config import get_settings
from app.services import gemini_text
from pydantic import BaseModel


class _DummySchema(BaseModel):
    value: str | None = None


def test_generate_json_empty_api_key_returns_none(monkeypatch) -> None:
    """With empty GEMINI_API_KEY, generate_json returns None without raising."""
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    try:
        result = gemini_text.generate_json("extract address", _DummySchema, system="sys")
        assert result is None
    finally:
        get_settings.cache_clear()


def test_generate_text_empty_api_key_returns_none(monkeypatch) -> None:
    """With empty GEMINI_API_KEY, generate_text returns None without raising."""
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    try:
        result = gemini_text.generate_text("hello", system="sys", max_chars=100)
        assert result is None
    finally:
        get_settings.cache_clear()


def test_generate_json_client_error_returns_none(monkeypatch) -> None:
    """Client/network errors in generate_json are caught and return None."""
    monkeypatch.setenv("GEMINI_API_KEY", "fake-test-key")
    get_settings.cache_clear()

    def _raise(_api_key: str) -> object:
        raise RuntimeError("boom")

    monkeypatch.setattr(gemini_text, "_get_client", _raise)
    try:
        assert gemini_text.generate_json("prompt", _DummySchema) is None
        assert gemini_text.generate_text("prompt") is None
    finally:
        get_settings.cache_clear()
