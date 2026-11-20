# OWNER: A
"""Generate synthetic order history CSV for BigQuery ML COD risk model training."""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

try:
    from ml.features import EXTRA, FEATURES, LABEL
except ModuleNotFoundError:
    from features import EXTRA, FEATURES, LABEL

TARGET_RATES: dict[str, float] = {
    "COD": 0.26,
    "PARTIAL_COD": 0.12,
    "PREPAID": 0.02,
}


def sigmoid(x: np.ndarray) -> np.ndarray:
    """Compute numerically stable logistic sigmoid."""
    return np.where(
        x >= 0,
        1.0 / (1.0 + np.exp(-x)),
        np.exp(x) / (1.0 + np.exp(x)),
    )


def find_offset_bisection(z_vals: np.ndarray, target_rate: float) -> float:
    """Find scalar offset b via bisection so mean(sigmoid(z_vals + b)) == target_rate."""
    lo, hi = -20.0, 20.0
    for _ in range(80):
        mid = 0.5 * (lo + hi)
        if float(np.mean(sigmoid(z_vals + mid))) < target_rate:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def mann_whitney_auc(y_true: np.ndarray, y_score: np.ndarray) -> float:
    """Compute ROC AUC using tie-aware rank-based Mann-Whitney U formula in numpy."""
    pos_mask = y_true == 1
    n_pos = int(np.sum(pos_mask))
    n_neg = len(y_true) - n_pos
    if n_pos == 0 or n_neg == 0:
        return 0.5

    order = np.argsort(y_score, kind="mergesort")
    sorted_scores = y_score[order]
    n = len(sorted_scores)
    ranks = np.empty(n, dtype=np.float64)

    i = 0
    while i < n:
        j = i + 1
        while j < n and sorted_scores[j] == sorted_scores[i]:
            j += 1
        avg_rank = 0.5 * (i + 1 + j)
        ranks[i:j] = avg_rank
        i = j

    inv_ranks = np.empty(n, dtype=np.float64)
    inv_ranks[order] = ranks
    sum_pos_ranks = float(np.sum(inv_ranks[pos_mask]))
    return (sum_pos_ranks - n_pos * (n_pos + 1) / 2.0) / (n_pos * n_neg)


def generate_dataset(rows: int, seed: int, noise: float) -> tuple[pd.DataFrame, float]:
    """Generate synthetic order history dataframe and return (df, oracle_auc)."""
    rng = np.random.default_rng(seed)

    payment_mode = rng.choice(["COD", "PREPAID", "PARTIAL_COD"], size=rows, p=[0.70, 0.25, 0.05])
    order_value_inr = np.clip(
        np.rint(rng.lognormal(mean=np.log(1100.0), sigma=0.6, size=rows)),
        299,
        4999,
    ).astype(np.int64)

    is_first_order = (rng.random(rows) < 0.60).astype(np.int64)
    raw_prior = np.clip(rng.geometric(p=1.0 / 3.0, size=rows), 1, 12).astype(np.int64)
    prior_orders = np.where(is_first_order == 1, 0, raw_prior).astype(np.int64)
    raw_rto = np.minimum(rng.binomial(prior_orders, 0.12), 3).astype(np.int64)
    prior_rto_count = np.where(prior_orders == 0, 0, raw_rto).astype(np.int64)

    missing_building = (rng.random(rows) < 0.25).astype(np.int64)
    missing_pincode = (rng.random(rows) < 0.05).astype(np.int64)
    missing_flat = (rng.random(rows) < 0.30).astype(np.int64)
    missing_landmark = (rng.random(rows) < 0.35).astype(np.int64)
    address_completeness = (
        4.0 - missing_flat - missing_building - missing_landmark - missing_pincode
    ) / 4.0

    pincode_city_mismatch = (rng.random(rows) < 0.04).astype(np.int64)
    pincode_rto_tier = rng.choice([0, 1, 2], size=rows, p=[0.55, 0.30, 0.15]).astype(np.int64)
    city_tier = rng.choice([1, 2, 3], size=rows, p=[0.50, 0.30, 0.20]).astype(np.int64)

    hour_probs = np.array(
        [0.08 / 6] * 6 + [0.07 / 3] * 3 + [0.50 / 9] * 9 + [0.35 / 6] * 6,
        dtype=np.float64,
    )
    hour_probs /= hour_probs.sum()
    order_hour_ist = rng.choice(np.arange(24), size=rows, p=hour_probs).astype(np.int64)

    num_items = rng.choice([1, 2, 3, 4], size=rows, p=[0.55, 0.25, 0.12, 0.08]).astype(np.int64)
    order_month = rng.integers(1, 7, size=rows, dtype=np.int64)

    z = (
        1.80 * is_first_order
        + 0.25 * prior_rto_count
        - 0.50 * (prior_orders >= 3)
        + 2.00 * missing_flat
        + 1.60 * ((missing_flat == 1) & (address_completeness <= 0.5))
        + 0.05 * missing_landmark
        + 0.25 * pincode_city_mismatch
        + 1.35 * (pincode_rto_tier >= 1)
        + 1.65 * (city_tier == 2)
        + 0.10 * (city_tier == 3)
        + 1.60 * (order_value_inr > 1400)
        + 0.10 * (order_hour_ist <= 5)
        - 0.80 * (num_items >= 2)
        - 1.20 * (address_completeness - 0.5)
    )
    z_noisy = z + rng.normal(0.0, noise, size=rows)

    offsets = np.zeros(rows, dtype=np.float64)
    for mode, target in TARGET_RATES.items():
        mask = payment_mode == mode
        offsets[mask] = find_offset_bisection(z_noisy[mask], target)

    probs_noisy = sigmoid(z_noisy + offsets)
    label_rto = (rng.random(rows) < probs_noisy).astype(np.int64)

    oracle_probs = sigmoid(z + offsets)
    oracle_auc = mann_whitney_auc(label_rto, oracle_probs)

    df = pd.DataFrame(
        {
            "payment_mode": payment_mode,
            "order_value_inr": order_value_inr,
            "is_first_order": is_first_order,
            "prior_orders": prior_orders,
            "prior_rto_count": prior_rto_count,
            "address_completeness": np.round(address_completeness, 4),
            "missing_flat": missing_flat,
            "missing_landmark": missing_landmark,
            "pincode_city_mismatch": pincode_city_mismatch,
            "pincode_rto_tier": pincode_rto_tier,
            "order_hour_ist": order_hour_ist,
            "num_items": num_items,
            "city_tier": city_tier,
            "order_month": order_month,
            "label_rto": label_rto,
        }
    )
    df = df[FEATURES + EXTRA + [LABEL]]
    return df, oracle_auc


def main() -> None:
    """Parse CLI args, generate synthetic history CSV, and print summary metrics."""
    parser = argparse.ArgumentParser(description="Generate synthetic order history CSV.")
    parser.add_argument("--rows", type=int, default=20000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--noise", type=float, default=2.95)
    parser.add_argument("--out", type=str, default="ml/data/order_history.csv")
    args = parser.parse_args()

    df, oracle_auc = generate_dataset(args.rows, args.seed, args.noise)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False)

    print(f"rows: {len(df)}")
    print(f"rto_rate_overall: {df['label_rto'].mean():.4f}")
    for mode in ("COD", "PARTIAL_COD", "PREPAID"):
        rate = df.loc[df["payment_mode"] == mode, "label_rto"].mean()
        print(f"rto_rate_{mode}: {rate:.4f}")
    print(f"oracle_auc: {oracle_auc:.4f}")


if __name__ == "__main__":
    main()
