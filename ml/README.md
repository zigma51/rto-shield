# RTO Shield AI — Synthetic Data & BigQuery ML Risk Model

## Files
- `features.py`: Canonical 13-feature list (`FEATURES`), label (`label_rto`), and split column (`order_month`).
- `generate_history.py`: Generates 20,000 synthetic Indian D2C orders with calibrated per-payment-mode RTO rates (`COD` 0.26, `PARTIAL_COD` 0.12, `PREPAID` 0.02).
- `reason_labels.py`: Maps each of the 13 feature names to `(reason_code, human_label)` for `services/risk.py`.
- `sql/train_model.sql`: Trains `BOOSTED_TREE_CLASSIFIER` (`cod_risk_model`) with custom split `is_eval = (order_month = 6)` and `enable_global_explain = TRUE`.
- `sql/evaluate.sql`: Evaluates `cod_risk_model` on the holdout month (`order_month = 6`).
- `sql/global_explain.sql`: Returns global feature attributions ordered descending.
- `sql/predict_examples.sql`: Runs `ML.EXPLAIN_PREDICT(..., STRUCT(3 AS top_k_features))` on the 3 hero scenarios (`priya`, `rahul`, `loyal_prepaid`).
- `load_and_train.sh`: End-to-end script: generate CSV → load to BigQuery → train → evaluate → global explain → predict examples → export `model_eval.json`.
- `export_eval.py`: Queries `ML.EVALUATE` and `ML.GLOBAL_EXPLAIN` and writes `ml/model_eval.json`.

## Final Tuned Parameters
- **Final `--noise` value**: `2.95` (with `--rows 20000 --seed 42`)
- **Oracle AUC**: `0.8346` (target: `0.78–0.84`)
- **BigQuery ML `roc_auc`**: `0.8249` (target: `0.72–0.84`)

## Run Order & How to Retrain
1. Set environment variables and activate Python environment with `ml/requirements.txt`:
   ```bash
   export GCP_PROJECT=<your-gcp-project>
   export BQ_DATASET=rto_shield
   ```
2. Run the full pipeline (generates `ml/data/order_history.csv`, replaces `${BQ_DATASET}.order_history`, retrains `${BQ_DATASET}.cod_risk_model`, runs eval/explain/examples, and updates `ml/model_eval.json`):
   ```bash
   bash ml/load_and_train.sh
   ```
3. To only regenerate the CSV locally (no GCP required):
   ```bash
   python ml/generate_history.py --rows 20000 --seed 42 --noise 2.95 --out ml/data/order_history.csv
   ```

## For the backend (A2)

### Exact `ML.EXPLAIN_PREDICT` Output Columns (verified on BigQuery)
- `predicted_label_rto` (`INT64`): `0` or `1`
- `probability` (`FLOAT64`): probability of **`predicted_label_rto`** (NOT always `label_rto = 1`!). Compute `prob_rto = probability if predicted_label_rto == 1 else (1.0 - probability)`.
- `top_feature_attributions` (`ARRAY<STRUCT<feature STRING, attribution FLOAT64>>`): top-k attributions toward `predicted_label_rto`. When `predicted_label_rto == 0`, negate `attribution` (or only surface reasons when `predicted_label_rto == 1`) so positive values always mean risk-increasing toward `label_rto = 1`.
- `baseline_prediction_value` (`FLOAT64`)
- `prediction_value` (`FLOAT64`)
- `approximation_error` (`FLOAT64`)
- Followed by all 13 input feature columns echoed back.

### Copy-Paste SQL Template (one literal row)
```sql
SELECT
  predicted_label_rto,
  probability,
  top_feature_attributions
FROM ML.EXPLAIN_PREDICT(
  MODEL `${GCP_PROJECT}.${BQ_DATASET}.cod_risk_model`,
  (
    SELECT
      @payment_mode AS payment_mode,
      @order_value_inr AS order_value_inr,
      @is_first_order AS is_first_order,
      @prior_orders AS prior_orders,
      @prior_rto_count AS prior_rto_count,
      @address_completeness AS address_completeness,
      @missing_flat AS missing_flat,
      @missing_landmark AS missing_landmark,
      @pincode_city_mismatch AS pincode_city_mismatch,
      @pincode_rto_tier AS pincode_rto_tier,
      @order_hour_ist AS order_hour_ist,
      @num_items AS num_items,
      @city_tier AS city_tier
  ),
  STRUCT(3 AS top_k_features)
);
```
