# OWNER: A
"""Webhook HMAC verification and idempotency tests."""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from tests.conftest import signed_post

SAMPLE_ORDER_PATH = Path(__file__).resolve().parents[2] / "samples" / "order_priya.json"


def _sample_order(event_id: str = "evt_test_001") -> dict:
    """Load the sample Priya order payload with a custom event_id."""
    data = json.loads(SAMPLE_ORDER_PATH.read_text(encoding="utf-8"))
    data["event_id"] = event_id
    return data


def test_order_webhook_bad_signature(client: TestClient) -> None:
    """Invalid HMAC signature returns HTTP 401."""
    payload = _sample_order("evt_bad_sig")
    resp = signed_post(client, "/webhooks/orders", payload, secret="wrong-secret")
    assert resp.status_code == 401


def test_order_webhook_valid_first_time_and_duplicate(client: TestClient) -> None:
    """Valid signature hits stub (501 in P0), and duplicate event_id returns 200 duplicate=True."""
    payload = _sample_order("evt_dup_001")

    # Note: A1 changes this first-time expectation from 501 to 200.
    first = signed_post(client, "/webhooks/orders", payload)
    assert first.status_code == 501
    assert first.json()["detail"] == "TODO(A1)"

    second = signed_post(client, "/webhooks/orders", payload)
    assert second.status_code == 200
    body = second.json()
    assert body["duplicate"] is True
    assert body["state"] == "RECEIVED"
