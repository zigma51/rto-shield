# OWNER: A
"""Simulated hosted payment page and completion callback endpoints."""
from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse

from app.models import PayCompleteRequest, PaymentWebhookResponse

router = APIRouter()


@router.get("/pay/{link_id}", response_class=HTMLResponse)
def payment_page(link_id: str) -> HTMLResponse:
    """Render the simulated test-payment page for link_id."""
    _ = link_id
    raise HTTPException(status_code=501, detail="TODO(A3)")


@router.post("/api/pay/{link_id}/complete", response_model=PaymentWebhookResponse)
def payment_complete(link_id: str, req: PayCompleteRequest) -> PaymentWebhookResponse:
    """Trigger a signed payment callback webhook for link_id."""
    _ = (link_id, req)
    raise HTTPException(status_code=501, detail="TODO(A3)")
