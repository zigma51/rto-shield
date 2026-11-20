# OWNER: B
"""WhatsApp-sim customer message endpoint."""
from collections.abc import Callable

from fastapi import APIRouter, HTTPException

from app.models import MessageRequest, MessageResponse
from app.repo import get_repo
from app.services import whatsapp

router = APIRouter()


def _run_stub[T](fn: Callable[[], T]) -> T:
    """Execute a stubbed call and convert NotImplementedError to HTTP 501."""
    try:
        return fn()
    except NotImplementedError as exc:
        raise HTTPException(status_code=501, detail=str(exc)) from exc


@router.post("/api/orders/{order_id}/messages", response_model=MessageResponse)
def post_message(order_id: str, req: MessageRequest) -> MessageResponse:
    """Handle a simulated WhatsApp customer reply for an order."""
    repo = get_repo()
    return _run_stub(lambda: whatsapp.handle_message(repo, order_id, req.text))
