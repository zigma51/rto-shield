# OWNER: A
"""Validate pincodes.json, customer_history.json, and seed_orders.json against Pydantic models."""
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, "backend")
from app.models import Order, TimelineEvent  # noqa: E402

DATA_DIR = Path("backend/app/data")


def expected_band(score: float) -> str:
    """Return expected risk band for thresholds 0.35 / 0.60 / 0.85."""
    if score < 0.35:
        return "LOW"
    if score < 0.60:
        return "MEDIUM"
    if score < 0.85:
        return "HIGH"
    return "VERY_HIGH"


def main() -> int:
    """Load and validate all seed data files."""
    pincodes = json.loads((DATA_DIR / "pincodes.json").read_text(encoding="utf-8"))
    customer_history = json.loads((DATA_DIR / "customer_history.json").read_text(encoding="utf-8"))
    seed = json.loads((DATA_DIR / "seed_orders.json").read_text(encoding="utf-8"))

    assert isinstance(pincodes, dict) and len(pincodes) >= 100, "pincodes.json too small"
    assert isinstance(customer_history, dict) and len(customer_history) >= 12, "customer_history.json too small"
    assert "+919800000001" not in customer_history, "Priya must not be in customer_history"
    assert "+919800000002" not in customer_history, "Rahul must not be in customer_history"

    orders = [Order.model_validate(o) for o in seed["orders"]]
    events = [TimelineEvent.model_validate(e) for e in seed["events"]]

    order_ids = {o.order_id for o in orders}
    assert "RS-1042" in order_ids, "Missing hero RS-1042"
    assert "RS-1077" in order_ids, "Missing hero RS-1077"

    state_counts: Counter[str] = Counter()
    band_counts: Counter[str] = Counter()

    for o in orders:
        state_counts[o.state] += 1
        if o.address.pincode:
            assert o.address.pincode in pincodes, f"Pincode {o.address.pincode} missing from pincodes.json"
        if o.risk is not None:
            band_counts[o.risk.band] += 1
            exp = expected_band(o.risk.score)
            assert o.risk.band == exp, f"{o.order_id}: band {o.risk.band} != expected {exp} for score {o.risk.score}"

    for ev in events:
        assert ev.order_id in order_ids, f"Event {ev.event_id} references unknown order_id {ev.order_id}"

    print(f"Validated {len(orders)} orders and {len(events)} events.")
    print("State counts:", dict(sorted(state_counts.items())))
    print("Band counts:", dict(sorted(band_counts.items())))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"VALIDATION FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
