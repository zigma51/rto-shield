# OWNER: A
"""Courier status and NDR event handling service."""
from app.models import CourierEvent, Order
from app.repo.base import Repo


def handle_courier_event(repo: Repo, event: CourierEvent, simulated: bool) -> Order:
    """Apply a courier event to an order and open/update NDR cases."""
    raise NotImplementedError("TODO(A4)")
