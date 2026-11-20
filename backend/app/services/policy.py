# OWNER: A
"""Merchant policy routing, ready-rule, and escalation engine."""
from app.models import MerchantPolicy, Order
from app.repo.base import Repo


def route(repo: Repo, order: Order, policy: MerchantPolicy) -> Order:
    """Route a scored order onto the risk ladder."""
    raise NotImplementedError("TODO(A2)")


def apply_ready_rule(repo: Repo, order: Order, policy: MerchantPolicy) -> Order:
    """Transition an order to READY_TO_SHIP when all policy conditions are met."""
    raise NotImplementedError("TODO(A2)")


def escalate(repo: Repo, order: Order, policy: MerchantPolicy) -> Order:
    """Escalate an unconfirmed order one step up the risk ladder."""
    raise NotImplementedError("TODO(A2)")
