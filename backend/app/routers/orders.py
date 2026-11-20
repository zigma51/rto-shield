# OWNER: A
"""Orders list, detail, and merchant action endpoints."""
from fastapi import APIRouter, HTTPException

from app.models import OrderActionRequest, OrderDetailResponse, OrderResponse, OrdersResponse
from app.repo import get_repo

router = APIRouter()


@router.get("/api/orders", response_model=OrdersResponse)
def list_orders(
    state: str | None = None,
    band: str | None = None,
    limit: int = 50,
) -> OrdersResponse:
    """List orders filtered by optional state and risk band."""
    repo = get_repo()
    return OrdersResponse(orders=repo.list_orders(state=state, band=band, limit=limit))


@router.get("/api/orders/{order_id}", response_model=OrderDetailResponse)
def get_order_detail(order_id: str) -> OrderDetailResponse:
    """Return an order with its timeline events and interactions."""
    repo = get_repo()
    order = repo.get_order(order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return OrderDetailResponse(
        order=order,
        events=repo.list_events(order_id),
        interactions=repo.list_interactions(order_id),
    )


@router.post("/api/orders/{order_id}/actions", response_model=OrderResponse)
def order_action(order_id: str, req: OrderActionRequest) -> OrderResponse:
    """Apply a merchant override or simulation action to an order."""
    _ = (order_id, req)
    raise HTTPException(status_code=501, detail="TODO(A1)")
