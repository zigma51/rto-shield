# OWNER: A
"""Demo reset, sample order creation, courier simulator, and default merchant policy."""
from fastapi import APIRouter, HTTPException

from app.models import (
    MerchantPolicy,
    NewOrderRequest,
    NewOrderResponse,
    Offer,
    OkStateResponse,
    ResetResponse,
    SimCourierRequest,
)
from app.repo import get_repo

router = APIRouter()

DEFAULT_POLICY = MerchantPolicy(
    merchant_id="kesar-demo",
    merchant_name="Kesar & Co. Ayurveda",
    thresholds={"medium": 0.35, "high": 0.60, "very_high": 0.85},
    allow_cod_bands=["LOW", "MEDIUM", "HIGH"],
    offers=[
        Offer(
            offer_id="PREPAID50",
            label="₹50 off if you pay online now",
            type="PREPAID_DISCOUNT",
            value_inr=50,
            min_band="MEDIUM",
        ),
        Offer(
            offer_id="PREPAID100",
            label="₹100 off if you pay online now",
            type="PREPAID_DISCOUNT",
            value_inr=100,
            min_band="HIGH",
        ),
        Offer(
            offer_id="PARTIAL199",
            label="Pay ₹199 now, rest on delivery",
            type="PARTIAL_COD",
            value_inr=199,
            min_band="HIGH",
        ),
    ],
    max_contact_attempts=3,
    quiet_hours={"start": "21:00", "end": "09:00", "tz": "Asia/Kolkata"},
    early_rto_enabled=True,
    early_rto_after_attempts=2,
    require_address_readback=True,
    ai_call_disclosure=(
        "Namaste! Main Kesar & Co. ki taraf se ek AI assistant bol rahi hoon, "
        "yeh call aapke order ki confirmation ke liye hai."
    ),
)


@router.post("/api/demo/reset", response_model=ResetResponse)
def reset_demo() -> ResetResponse:
    """Wipe operational state, re-seed the default merchant policy, and return order count."""
    repo = get_repo()
    repo.reset_all()
    repo.save_policy(DEFAULT_POLICY)
    # TODO(A1): load seed_orders.json
    return ResetResponse(count=0)


@router.post("/api/demo/new-order", response_model=NewOrderResponse)
def demo_new_order(req: NewOrderRequest) -> NewOrderResponse:
    """Generate and submit a signed demo order webhook."""
    _ = req
    raise HTTPException(status_code=501, detail="TODO(A1)")


@router.post("/api/sim/courier", response_model=OkStateResponse)
def sim_courier(req: SimCourierRequest) -> OkStateResponse:
    """Emit a simulated signed courier webhook event."""
    _ = req
    raise HTTPException(status_code=501, detail="TODO(A4)")
