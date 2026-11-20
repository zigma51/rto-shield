# OWNER: A
"""Firestore repository stub (implemented in A1)."""
from app.models import Interaction, MerchantPolicy, Order, TimelineEvent
from app.repo.base import Repo


class FirestoreRepo(Repo):
    """Firestore-backed repository stub."""

    def __init__(self) -> None:
        """Initialise Firestore client."""
        raise NotImplementedError("TODO(A1)")

    def next_order_id(self) -> str:
        """Return the next sequential order id."""
        raise NotImplementedError("TODO(A1)")

    def get_order(self, order_id: str) -> Order | None:
        """Fetch an order by id."""
        raise NotImplementedError("TODO(A1)")

    def list_orders(
        self,
        state: str | None = None,
        band: str | None = None,
        limit: int = 50,
    ) -> list[Order]:
        """List orders with optional filters."""
        raise NotImplementedError("TODO(A1)")

    def save_order(self, order: Order) -> None:
        """Save an order document."""
        raise NotImplementedError("TODO(A1)")

    def append_event(self, event: TimelineEvent) -> None:
        """Append a timeline event document."""
        raise NotImplementedError("TODO(A1)")

    def list_events(self, order_id: str) -> list[TimelineEvent]:
        """List timeline events for an order."""
        raise NotImplementedError("TODO(A1)")

    def save_interaction(self, interaction: Interaction) -> None:
        """Save an interaction document."""
        raise NotImplementedError("TODO(A1)")

    def get_interaction(self, interaction_id: str) -> Interaction | None:
        """Fetch an interaction by id."""
        raise NotImplementedError("TODO(A1)")

    def list_interactions(self, order_id: str) -> list[Interaction]:
        """List interactions for an order."""
        raise NotImplementedError("TODO(A1)")

    def get_policy(self, merchant_id: str) -> MerchantPolicy | None:
        """Fetch a merchant policy."""
        raise NotImplementedError("TODO(A1)")

    def save_policy(self, policy: MerchantPolicy) -> None:
        """Save a merchant policy."""
        raise NotImplementedError("TODO(A1)")

    def check_and_mark_idempotent(self, event_id: str, kind: str) -> bool:
        """Check and mark an idempotency key."""
        raise NotImplementedError("TODO(A1)")

    def save_payment_link(self, link: dict) -> None:
        """Save a payment link record."""
        raise NotImplementedError("TODO(A1)")

    def get_payment_link(self, link_id: str) -> dict | None:
        """Fetch a payment link record."""
        raise NotImplementedError("TODO(A1)")

    def reset_all(self) -> None:
        """Reset all operational collections."""
        raise NotImplementedError("TODO(A1)")
