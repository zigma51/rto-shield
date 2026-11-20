# OWNER: A
"""Mapping from BigQuery ML feature names to reason codes and human-readable labels."""

# positive_only: bool = True — only positive attributions (risk-increasing) become reasons.
REASON_LABELS: dict[str, tuple[str, str]] = {
    "is_first_order": ("FIRST_ORDER", "First order from this customer"),
    "prior_rto_count": ("PRIOR_RTO", "Previous returned orders"),
    "payment_mode": ("PAYMENT_MODE_COD", "Cash on delivery"),
    "pincode_city_mismatch": ("PINCODE_CITY_MISMATCH", "Pincode and city don't match"),
    "pincode_rto_tier": ("HIGH_RISK_PINCODE", "High-return area"),
    "order_value_inr": ("HIGH_ORDER_VALUE", "High order value"),
    "order_hour_ist": ("LATE_NIGHT_ORDER", "Late-night order"),
    "city_tier": ("CITY_TIER", "Tier-2/3 city"),
    "missing_landmark": ("ADDRESS_MISSING_LANDMARK", "Landmark missing"),
    "missing_flat": ("ADDRESS_MISSING_FLAT", "Flat / house number missing"),
    "address_completeness": ("ADDRESS_INCOMPLETE", "Incomplete address"),
    "prior_orders": ("FEW_PRIOR_ORDERS", "Few previous orders"),
    "num_items": ("NUM_ITEMS", "Order size"),
}
