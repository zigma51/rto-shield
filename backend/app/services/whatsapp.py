# OWNER: B
"""WhatsApp-style simulated messaging channel service."""
from app.models import MessageResponse, Order
from app.repo.base import Repo


def send_opener(repo: Repo, order: Order) -> None:
    """Send an automated WhatsApp-sim confirmation opener for a MEDIUM-risk order."""
    # TODO(B4)
    return None


def handle_message(repo: Repo, order_id: str, text: str) -> MessageResponse:
    """Process an incoming customer message and execute approved backend tools."""
    raise NotImplementedError("TODO(B4)")
