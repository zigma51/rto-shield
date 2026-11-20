# OWNER: A
"""COD risk scoring service (BigQuery ML + rules).

Design principle: Gemini proposes; typed tools, merchant policy and the audit trail decide.
"""
import logging
from datetime import UTC, datetime, timedelta, timezone

from google.cloud import bigquery

from app.config import get_settings
from app.models import MerchantPolicy, Order, RiskAssessment, RiskBand, RiskReason
from app.services import address as address_svc
from app.services import timeline

logger = logging.getLogger(__name__)

_IST = timezone(timedelta(hours=5, minutes=30))
_BQ_TIMEOUT_SECONDS = 3.0
_PAYMENT_BASELINES: dict[str, float] = {
    "COD": 0.25,
    "PARTIAL_COD": 0.12,
    "PREPAID": 0.02,
}


def _load_pincodes_safe() -> dict:
    """Load pincodes mapping from address service when available, else empty dict."""
    load_fn = getattr(address_svc, "load_pincodes", None)
    if not callable(load_fn):
        return {}
    try:
        data = load_fn()
    except NotImplementedError:
        return {}
    return data if isinstance(data, dict) else {}


def _order_hour_ist(created_at: str) -> int | None:
    """Parse an ISO-8601 timestamp and return its hour in IST (0-23), or None on failure."""
    try:
        dt = datetime.fromisoformat(created_at)
    except (ValueError, TypeError):
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(_IST).hour


def band_for(score: float, thresholds: dict) -> RiskBand:
    """Map a risk score in [0, 1] to a RiskBand using merchant thresholds."""
    if score < thresholds["medium"]:
        return "LOW"
    if score < thresholds["high"]:
        return "MEDIUM"
    if score < thresholds["very_high"]:
        return "HIGH"
    return "VERY_HIGH"


def compute_rules(order: Order) -> tuple[float, list[RiskReason]]:
    """Compute a deterministic, explainable rule-based COD risk score and top reasons."""
    baseline = _PAYMENT_BASELINES.get(order.payment.mode, 0.25)
    reasons: list[RiskReason] = []
    is_prepaid = order.payment.mode == "PREPAID"

    if not is_prepaid and order.customer.prior_orders == 0:
        reasons.append(
            RiskReason(
                code="FIRST_ORDER",
                label="First order from this customer",
                weight=0.15,
            )
        )

    if order.customer.prior_rto >= 1:
        rto_weight = round(min(0.20 * order.customer.prior_rto, 0.40), 2)
        reasons.append(
            RiskReason(
                code="PRIOR_RTO",
                label="Previous returned orders",
                weight=rto_weight,
            )
        )

    if not is_prepaid:
        if "flat_house" in order.address.missing_fields:
            reasons.append(
                RiskReason(
                    code="ADDRESS_MISSING_FLAT",
                    label="Flat / house number missing",
                    weight=0.20,
                )
            )
        if "landmark" in order.address.missing_fields:
            reasons.append(
                RiskReason(
                    code="ADDRESS_MISSING_LANDMARK",
                    label="Landmark missing",
                    weight=0.05,
                )
            )
        if "PINCODE_CITY_MISMATCH" in order.address.issues:
            reasons.append(
                RiskReason(
                    code="PINCODE_CITY_MISMATCH",
                    label="Pincode and city don't match",
                    weight=0.15,
                )
            )
        if "PINCODE_INVALID" in order.address.issues:
            reasons.append(
                RiskReason(
                    code="PINCODE_INVALID",
                    label="Pincode looks invalid",
                    weight=0.10,
                )
            )

        pincodes = _load_pincodes_safe()
        pin = order.address.pincode
        if pin and pin in pincodes:
            tier = pincodes[pin].get("rto_tier")
            if tier == 2:
                reasons.append(
                    RiskReason(
                        code="HIGH_RTO_AREA",
                        label="High-return area",
                        weight=0.10,
                    )
                )
            elif tier == 1:
                reasons.append(
                    RiskReason(
                        code="HIGH_RTO_AREA",
                        label="High-return area",
                        weight=0.05,
                    )
                )

        if order.order_value_inr > 2500:
            reasons.append(
                RiskReason(
                    code="HIGH_VALUE",
                    label="High order value",
                    weight=0.07,
                )
            )

        hour_ist = _order_hour_ist(order.created_at)
        if hour_ist is not None and hour_ist <= 5:
            reasons.append(
                RiskReason(
                    code="LATE_NIGHT",
                    label="Late-night order",
                    weight=0.05,
                )
            )

    if order.customer.prior_orders >= 3 and order.customer.prior_rto == 0:
        reasons.append(
            RiskReason(
                code="LOYAL_CUSTOMER",
                label="Repeat customer, no returns",
                weight=-0.15,
            )
        )

    raw_total = baseline + sum(reason.weight for reason in reasons)
    final_rules = round(max(0.0, min(1.0, raw_total)), 2)
    top_reasons = sorted(reasons, key=lambda r: abs(r.weight), reverse=True)[:5]
    return final_rules, top_reasons


def ml_score(order: Order) -> float | None:
    """Query BigQuery ML for RTO probability of label 1, or return None on fallback."""
    settings = get_settings()
    if not settings.use_bqml or not settings.gcp_project:
        return None

    pincodes = _load_pincodes_safe()
    pin_entry = pincodes.get(order.address.pincode or "", {})
    pincode_rto_tier = int(pin_entry.get("rto_tier", 0))
    city_tier = int(pin_entry.get("city_tier", 1))
    hour_ist = _order_hour_ist(order.created_at)
    order_hour_ist = hour_ist if hour_ist is not None else 12
    num_items = sum(item.qty for item in order.items)

    query = (
        f"SELECT predicted_label_rto_probs FROM ML.PREDICT("
        f"MODEL `{settings.gcp_project}.{settings.bq_dataset}.cod_risk_model`, "
        "(SELECT "
        "@payment_mode AS payment_mode, "
        "@order_value_inr AS order_value_inr, "
        "@is_first_order AS is_first_order, "
        "@prior_orders AS prior_orders, "
        "@prior_rto_count AS prior_rto_count, "
        "@address_completeness AS address_completeness, "
        "@missing_flat AS missing_flat, "
        "@missing_landmark AS missing_landmark, "
        "@pincode_city_mismatch AS pincode_city_mismatch, "
        "@pincode_rto_tier AS pincode_rto_tier, "
        "@order_hour_ist AS order_hour_ist, "
        "@num_items AS num_items, "
        "@city_tier AS city_tier"
        "))"
    )
    params = [
        bigquery.ScalarQueryParameter("payment_mode", "STRING", order.payment.mode),
        bigquery.ScalarQueryParameter("order_value_inr", "INT64", int(order.order_value_inr)),
        bigquery.ScalarQueryParameter(
            "is_first_order", "INT64", 1 if order.customer.prior_orders == 0 else 0
        ),
        bigquery.ScalarQueryParameter("prior_orders", "INT64", int(order.customer.prior_orders)),
        bigquery.ScalarQueryParameter("prior_rto_count", "INT64", int(order.customer.prior_rto)),
        bigquery.ScalarQueryParameter(
            "address_completeness", "FLOAT64", float(order.address.completeness_score)
        ),
        bigquery.ScalarQueryParameter(
            "missing_flat", "INT64", 1 if "flat_house" in order.address.missing_fields else 0
        ),
        bigquery.ScalarQueryParameter(
            "missing_landmark", "INT64", 1 if "landmark" in order.address.missing_fields else 0
        ),
        bigquery.ScalarQueryParameter(
            "pincode_city_mismatch",
            "INT64",
            1 if "PINCODE_CITY_MISMATCH" in order.address.issues else 0,
        ),
        bigquery.ScalarQueryParameter("pincode_rto_tier", "INT64", pincode_rto_tier),
        bigquery.ScalarQueryParameter("order_hour_ist", "INT64", order_hour_ist),
        bigquery.ScalarQueryParameter("num_items", "INT64", num_items),
        bigquery.ScalarQueryParameter("city_tier", "INT64", city_tier),
    ]

    try:
        client = bigquery.Client(project=settings.gcp_project)
        job_config = bigquery.QueryJobConfig(query_parameters=params)
        job = client.query(query, job_config=job_config, timeout=_BQ_TIMEOUT_SECONDS)
        rows = list(job.result(timeout=_BQ_TIMEOUT_SECONDS))
        if not rows:
            logger.warning("order_id=%s event_type=RISK_SCORED bqml_error=EmptyResult", order.order_id)
            return None
        row = rows[0]
        probs = (
            row["predicted_label_rto_probs"]
            if hasattr(row, "__getitem__")
            else row.predicted_label_rto_probs
        )
        for entry in probs or []:
            label = entry["label"] if hasattr(entry, "__getitem__") else entry.label
            if label == 1:
                prob = entry["prob"] if hasattr(entry, "__getitem__") else entry.prob
                return float(prob)
        logger.warning("order_id=%s event_type=RISK_SCORED bqml_error=MissingLabel", order.order_id)
        return None
    except Exception as exc:
        logger.warning(
            "order_id=%s event_type=RISK_SCORED bqml_error=%s detail=%s",
            order.order_id,
            type(exc).__name__,
            str(exc)[:200],
        )
        return None


def score(order: Order, policy: MerchantPolicy) -> RiskAssessment:
    """Compute COD risk score, band, and human-readable reasons."""
    rules, reasons = compute_rules(order)
    ml = ml_score(order)

    if ml is not None:
        final = round(max(0.0, min(1.0, 0.7 * ml + 0.3 * rules)), 2)
        method = "bqml+rules"
        model_version: str | None = "cod_risk_model"
    else:
        final = rules
        method = "rules_only"
        model_version = None

    band = band_for(final, policy.thresholds)
    return RiskAssessment(
        score=final,
        band=band,
        ml_score=ml,
        rules_score=rules,
        method=method,
        reasons=reasons,
        model_version=model_version,
        scored_at=timeline.now_iso(),
    )
