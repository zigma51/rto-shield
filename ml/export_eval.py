# OWNER: A
"""Export BigQuery ML evaluation metrics and global feature attributions to ml/model_eval.json."""

from __future__ import annotations

import json
import os
from datetime import UTC, datetime
from pathlib import Path

from google.cloud import bigquery


def main() -> None:
    """Query ML.EVALUATE and ML.GLOBAL_EXPLAIN and write ml/model_eval.json."""
    project = os.environ["GCP_PROJECT"]
    dataset = os.environ.get("BQ_DATASET", "rto_shield")
    client = bigquery.Client(project=project)

    eval_sql = (
        Path("ml/sql/evaluate.sql")
        .read_text()
        .replace("${PROJECT}", project)
        .replace("${DATASET}", dataset)
    )
    explain_sql = (
        Path("ml/sql/global_explain.sql")
        .read_text()
        .replace("${PROJECT}", project)
        .replace("${DATASET}", dataset)
    )
    count_sql = (
        f"SELECT COUNT(*) AS trained_rows FROM `{project}.{dataset}.order_history` "
        "WHERE order_month < 6"
    )

    eval_rows = [dict(r) for r in client.query(eval_sql).result()]
    if not eval_rows:
        raise RuntimeError("ML.EVALUATE returned no rows")
    eval_row = eval_rows[0]
    print("ML.EVALUATE columns:", list(eval_row.keys()))
    print("ML.EVALUATE row:", eval_row)

    explain_rows = [dict(r) for r in client.query(explain_sql).result()]
    if explain_rows:
        print("ML.GLOBAL_EXPLAIN columns:", list(explain_rows[0].keys()))

    count_rows = [dict(r) for r in client.query(count_sql).result()]
    trained_rows = int(count_rows[0]["trained_rows"]) if count_rows else 0

    metrics: dict[str, float] = {}
    for key in ("roc_auc", "precision", "recall", "log_loss"):
        if key in eval_row and eval_row[key] is not None:
            metrics[key] = round(float(eval_row[key]), 4)

    top_features = [
        {
            "feature": str(r["feature"]),
            "attribution": round(float(r["attribution"]), 4),
        }
        for r in explain_rows
    ]

    output = {
        "model_type": "BOOSTED_TREE_CLASSIFIER",
        "trained_rows": trained_rows,
        "metrics": metrics,
        "top_features": top_features,
        "generated_at": datetime.now(UTC).isoformat(),
        "data": "synthetic",
    }
    out_path = Path("ml/model_eval.json")
    out_path.write_text(json.dumps(output, indent=2) + "\n")
    print(f"Wrote {out_path}")


if __name__ == "__main__":
    main()
