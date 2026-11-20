# OWNER: A
"""Signed webhook receivers for orders, courier events, and payment callbacks."""
from collections.abc import Callable

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

from app.config import get_settings
from app.models import (
    CourierEvent,
    IncomingOrder,
    OkStateResponse,
    OrderWebhookResponse,
    PaymentEvent,
    PaymentWebhookResponse,
)
from app.repo import get_repo
from app.security import verify_signature
from app.services import courier, pipeline

router = APIRouter()


def _run_stub[T](fn: Callable[[], T]) -> T:
    """Execute a stubbed service call and map NotImplementedError to HTTP 501."""
    try:
        return fn()
    except NotImplementedError as exc:
        raise HTTPException(status_code=501, detail=str(exc)) from exc


@router.post("/webhooks/orders", response_model=OrderWebhookResponse)
async def webhook_orders(request: Request) -> OrderWebhookResponse:
    """Receive a signed merchant order webhook with HMAC verification and idempotency."""
    settings = get_settings()
    raw_body = await request.body()
    if not verify_signature(raw_body, request.headers.get("X-RTO-Signature"), settings.webhook_secret):
        raise HTTPException(status_code=401, detail="Invalid signature")
    try:
        payload = IncomingOrder.model_validate_json(raw_body)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors(include_input=False)) from exc

    repo = get_repo()
    if not repo.check_and_mark_idempotent(payload.event_id, "order"):
        return OrderWebhookResponse(order_id="", state="RECEIVED", duplicate=True)

    order = _run_stub(lambda: pipeline.process_new_order(repo, ""))
    return OrderWebhookResponse(
        order_id=order.order_id,
        state=order.state,
        risk_band=order.risk.band if order.risk else None,
        duplicate=False,
    )


@router.post("/webhooks/courier", response_model=OkStateResponse)
async def webhook_courier(request: Request) -> OkStateResponse:
    """Receive a signed courier status webhook with HMAC verification and idempotency."""
    settings = get_settings()
    raw_body = await request.body()
    if not verify_signature(raw_body, request.headers.get("X-RTO-Signature"), settings.webhook_secret):
        raise HTTPException(status_code=401, detail="Invalid signature")
    try:
        payload = CourierEvent.model_validate_json(raw_body)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors(include_input=False)) from exc

    repo = get_repo()
    if not repo.check_and_mark_idempotent(payload.event_id, "courier"):
        return OkStateResponse(ok=True, state=None)

    order = _run_stub(lambda: courier.handle_courier_event(repo, payload, simulated=False))
    return OkStateResponse(ok=True, state=order.state)


@router.post("/webhooks/payment", response_model=PaymentWebhookResponse)
async def webhook_payment(request: Request) -> PaymentWebhookResponse:
    """Receive a signed payment callback webhook with HMAC verification and idempotency."""
    settings = get_settings()
    raw_body = await request.body()
    if not verify_signature(
        raw_body,
        request.headers.get("X-RTO-Signature"),
        settings.payment_webhook_secret,
    ):
        raise HTTPException(status_code=401, detail="Invalid signature")
    try:
        payload = PaymentEvent.model_validate_json(raw_body)
    except ValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.errors(include_input=False)) from exc

    repo = get_repo()
    if not repo.check_and_mark_idempotent(payload.event_id, "payment"):
        return PaymentWebhookResponse(ok=True, payment_status=None)

    raise HTTPException(status_code=501, detail="TODO(A3)")
