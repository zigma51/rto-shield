# OWNER: A
"""Feature schema and column definitions for the RTO Shield BigQuery ML risk model."""

FEATURES: list[str] = [
    "payment_mode",
    "order_value_inr",
    "is_first_order",
    "prior_orders",
    "prior_rto_count",
    "address_completeness",
    "missing_flat",
    "missing_landmark",
    "pincode_city_mismatch",
    "pincode_rto_tier",
    "order_hour_ist",
    "num_items",
    "city_tier",
]
LABEL: str = "label_rto"
EXTRA: list[str] = ["order_month"]  # used only for the train/eval split, never as a feature
