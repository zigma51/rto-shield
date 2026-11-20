# OWNER: A
"""Simulated payment link creation service."""
import uuid

from app.config import get_settings
from app.models import Offer, Order
from app.repo.base import Repo
from app.services import timeline


def create_link(repo: Repo, order: Order, offer: Offer) -> dict:
    """Create and persist a simulated payment link for an approved offer."""
    link_id = "lnk_" + uuid.uuid4().hex[:10]
    if offer.type == "PREPAID_DISCOUNT":
        amount_inr = max(order.order_value_inr - offer.value_inr, 1)
    elif offer.type == "PARTIAL_COD":
        amount_inr = offer.value_inr
    else:
        raise ValueError(f"Unsupported offer type: {offer.type}")

    base_url = get_settings().public_base_url.rstrip("/")
    url = f"{base_url}/pay/{link_id}"
    link = {
        "link_id": link_id,
        "order_id": order.order_id,
        "offer_id": offer.offer_id,
        "amount_inr": amount_inr,
        "offer_type": offer.type,
        "url": url,
        "status": "CREATED",
        "created_at": timeline.now_iso(),
    }
    repo.save_payment_link(link)
    return link
