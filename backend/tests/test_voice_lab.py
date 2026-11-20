# OWNER: B
"""Tests for the temporary Voice Lab test-session endpoint."""
import pytest
from fastapi.testclient import TestClient


def test_voice_test_session_requires_api_key(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """POST /api/voice/test-session returns 503 with empty GEMINI_API_KEY and makes no network call."""
    from app.config import get_settings

    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    resp = client.post("/api/voice/test-session")
    assert resp.status_code == 503
    assert resp.json() == {"detail": "GEMINI_API_KEY not set"}


def test_contract_voice_routes_remain_stubbed(client: TestClient) -> None:
    """The three contract voice routes remain HTTP 501 stubs until B2."""
    r1 = client.post(
        "/api/voice/session",
        json={"order_id": "RS-1042", "workflow": "PRE_DISPATCH", "language": "hi"},
    )
    assert r1.status_code == 501

    r2 = client.post(
        "/api/voice/int_1/transcript",
        json={"items": [{"role": "agent", "text": "Namaste", "ts": "2026-11-20T10:00:00Z"}]},
    )
    assert r2.status_code == 501

    r3 = client.post("/api/voice/int_1/end", json={"reason": "completed"})
    assert r3.status_code == 501
