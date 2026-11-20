# OWNER: A
"""Order ingestion and processing pipeline."""
from app.models import Order
from app.repo.base import Repo


def process_new_order(repo: Repo, order_id: str) -> Order:
    """Analyze address, score risk, and route a newly received order."""
    raise NotImplementedError("TODO(A1)")
