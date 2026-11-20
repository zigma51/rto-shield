# OWNER: A
"""COD risk scoring service (BigQuery ML + rules)."""
from app.models import MerchantPolicy, Order, RiskAssessment


def score(order: Order, policy: MerchantPolicy) -> RiskAssessment:
    """Compute COD risk score, band, and human-readable reasons."""
    raise NotImplementedError("TODO(A2)")
