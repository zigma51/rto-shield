# OWNER: A
"""Simulated payment link creation service."""
from app.models import Offer, Order
from app.repo.base import Repo


def create_link(repo: Repo, order: Order, offer: Offer) -> dict:
    """Create and persist a simulated payment link for an approved offer."""
    raise NotImplementedError("TODO(A3)")
