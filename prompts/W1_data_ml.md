# W1-ML (D3) — Synthetic history + BigQuery ML risk model (Suraj, branch `feat/data-ml`, ~2 h)
Independent of every other branch: touches only `ml/`. The generator and CSV steps need no cloud access; the BigQuery steps need the GCP project from D1 (`GCP_PROJECT` set, `gcloud auth application-default login` done, dataset `rto_shield` created).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §3, §5, `prompts/A_backend.md` section A2 (the feature list the backend will send to this model — names must match exactly).

## Allowed paths
`ml/**` only. Do not edit anything under `backend/`.

## Files to create (every `.py` starts with `# OWNER: A`)
```
ml/README.md
ml/requirements.txt            # pandas>=2.2, numpy>=1.26, google-cloud-bigquery>=3.25
ml/features.py
ml/generate_history.py
ml/reason_labels.py
ml/load_and_train.sh
ml/export_eval.py
ml/sql/train_model.sql
ml/sql/evaluate.sql
ml/sql/global_explain.sql
ml/sql/predict_examples.sql
ml/.gitignore                  # data/*.csv
```

## 1. `features.py`
```python
FEATURES = ["payment_mode", "order_value_inr", "is_first_order", "prior_orders", "prior_rto_count",
            "address_completeness", "missing_flat", "missing_landmark", "pincode_city_mismatch",
            "pincode_rto_tier", "order_hour_ist", "num_items", "city_tier"]
LABEL = "label_rto"
EXTRA = ["order_month"]            # used only for the train/eval split, never as a feature
```
Types: `payment_mode` STRING (`COD`/`PREPAID`/`PARTIAL_COD`); `address_completeness` FLOAT64; everything else INT64 (booleans are 0/1).

## 2. `generate_history.py`
CLI: `python ml/generate_history.py --rows 20000 --seed 42 --noise 0.7 --out ml/data/order_history.csv`. Use only numpy/pandas.
Feature distributions (use `numpy.random.default_rng(seed)`):
- `payment_mode`: COD 70%, PREPAID 25%, PARTIAL_COD 5%.
- `order_value_inr`: lognormal(mean=ln 1100, sigma=0.6), clipped to 299–4999, rounded to int.
- `is_first_order`: Bernoulli 0.6. `prior_orders`: 0 if first order else integer in 1..12 (geometric, mean ~3). `prior_rto_count`: 0 if no prior orders else Binomial(prior_orders, 0.12) capped at 3.
- Hidden address flags (not exported): `missing_building` Bernoulli 0.25, `missing_pincode` Bernoulli 0.05. Exported: `missing_flat` Bernoulli 0.30, `missing_landmark` Bernoulli 0.35.
- `address_completeness = (4 - missing_flat - missing_building - missing_landmark - missing_pincode) / 4`.
- `pincode_city_mismatch` Bernoulli 0.04. `pincode_rto_tier` choice [0,1,2] p [0.55,0.30,0.15]. `city_tier` choice [1,2,3] p [0.5,0.3,0.2].
- `order_hour_ist`: 0–23 with weights: hours 0–5 total 8%, 6–8 total 7%, 9–17 total 50%, 18–23 total 35% (uniform within each block).
- `num_items`: choice [1,2,3,4] p [0.55,0.25,0.12,0.08]. `order_month`: uniform integer 1..6.

Label model (logit, WITHOUT payment term):
```
z = 0.45*is_first_order + 0.70*prior_rto_count - 0.50*(prior_orders >= 3)
  + 0.60*missing_flat + 0.25*missing_landmark + 0.90*pincode_city_mismatch
  + 0.50*pincode_rto_tier + 0.25*(city_tier==2) + 0.50*(city_tier==3)
  + 0.35*(order_value_inr > 2500) + 0.30*(order_hour_ist <= 5) - 0.15*(num_items >= 3)
  - 0.80*(address_completeness - 0.5)
z_noisy = z + Normal(0, noise)
```
Then, per payment mode separately, find an offset by bisection so that mean(sigmoid(z_noisy + offset)) equals the target: COD 0.26, PARTIAL_COD 0.12, PREPAID 0.02. Sample `label_rto ~ Bernoulli(sigmoid(z_noisy + offset))`.
Print: rows, RTO rate overall and per payment mode, and the **oracle AUC** (AUC of `sigmoid(z + offset)` against the label, computed with a rank-based Mann–Whitney formula in numpy, no sklearn). Tune `--noise` by hand until oracle AUC is between 0.78 and 0.84 (BigQuery's model will land a little below). Write the final noise value into `ml/README.md`.
Output CSV columns in this order: `FEATURES + ["order_month", "label_rto"]`.

## 3. `sql/train_model.sql` (placeholders `${PROJECT}` and `${DATASET}`; substitute with `envsubst`)
```sql
CREATE OR REPLACE MODEL `${PROJECT}.${DATASET}.cod_risk_model`
OPTIONS (
  model_type = 'BOOSTED_TREE_CLASSIFIER',
  input_label_cols = ['label_rto'],
  data_split_method = 'CUSTOM',
  data_split_col = 'is_eval',
  enable_global_explain = TRUE,
  max_iterations = 50,
  auto_class_weights = FALSE
) AS
SELECT payment_mode, order_value_inr, is_first_order, prior_orders, prior_rto_count, address_completeness,
       missing_flat, missing_landmark, pincode_city_mismatch, pincode_rto_tier, order_hour_ist, num_items,
       city_tier, label_rto, (order_month = 6) AS is_eval
FROM `${PROJECT}.${DATASET}.order_history`;
```
If BigQuery rejects an option, check the current docs for `CREATE MODEL` boosted trees and fix ONLY that option; if boosted trees are unavailable or take longer than 10 minutes, change `model_type` to `'LOGISTIC_REG'` (drop `max_iterations` if needed) and say so in the report.

`evaluate.sql`: `SELECT * FROM ML.EVALUATE(MODEL ...)` (eval split is used automatically).
`global_explain.sql`: `SELECT * FROM ML.GLOBAL_EXPLAIN(MODEL ...) ORDER BY attribution DESC`.
`predict_examples.sql`: one query using `ML.EXPLAIN_PREDICT(MODEL ..., (SELECT ... UNION ALL SELECT ... UNION ALL SELECT ...), STRUCT(3 AS top_k_features))` with an extra literal column `scenario` (BigQuery ignores unknown columns; if it complains, run three queries instead) for these scenarios:
| scenario | payment_mode | value | first | prior_orders | prior_rto | completeness | missing_flat | missing_landmark | mismatch | tier | hour | items | city_tier |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| priya | COD | 1499 | 1 | 0 | 0 | 0.5 | 1 | 0 | 0 | 0 | 11 | 1 | 1 |
| rahul | COD | 899 | 1 | 0 | 0 | 1.0 | 0 | 0 | 0 | 1 | 14 | 1 | 2 |
| loyal_prepaid | PREPAID | 1299 | 0 | 8 | 0 | 1.0 | 0 | 0 | 0 | 0 | 15 | 2 | 1 |

## 4. `load_and_train.sh` (`set -euo pipefail`, requires `GCP_PROJECT`, optional `BQ_DATASET` default `rto_shield`)
1. `python ml/generate_history.py ...`
2. `bq --project_id=$GCP_PROJECT load --source_format=CSV --skip_leading_rows=1 --replace $BQ_DATASET.order_history ml/data/order_history.csv payment_mode:STRING,order_value_inr:INT64,is_first_order:INT64,prior_orders:INT64,prior_rto_count:INT64,address_completeness:FLOAT64,missing_flat:INT64,missing_landmark:INT64,pincode_city_mismatch:INT64,pincode_rto_tier:INT64,order_hour_ist:INT64,num_items:INT64,city_tier:INT64,order_month:INT64,label_rto:INT64`
3. train (envsubst the SQL, `bq query --use_legacy_sql=false`), then evaluate, global explain, `python ml/export_eval.py`.

## 5. `export_eval.py`
Using `google-cloud-bigquery`, run `evaluate.sql` and `global_explain.sql` and write `ml/model_eval.json`:
```json
{ "model_type": "...", "trained_rows": 0, "metrics": {"roc_auc": 0.0, "precision": 0.0, "recall": 0.0, "log_loss": 0.0},
  "top_features": [{"feature": "...", "attribution": 0.0}], "generated_at": "ISO", "data": "synthetic" }
```
Take metric field names from the real `ML.EVALUATE` output (do not assume them; print the columns first). Round to 4 decimals.

## 6. `reason_labels.py`
`REASON_LABELS: dict[str, tuple[str, str]]` mapping each feature name → `(reason_code, human_label)`, e.g. `"missing_flat": ("ADDRESS_MISSING_FLAT", "Flat / house number missing")`. Required keys: all 13 features. The backend uses this to turn `ML.EXPLAIN_PREDICT` attributions into reasons. Also `positive_only: bool = True` doc comment: only positive attributions (risk-increasing) become reasons. Labels (English, ≤ 40 chars): first_order "First order from this customer", prior_rto_count "Previous returned orders", payment_mode "Cash on delivery", pincode_city_mismatch "Pincode and city don't match", pincode_rto_tier "High-return area", order_value_inr "High order value", order_hour_ist "Late-night order", city_tier "Tier-2/3 city", missing_landmark "Landmark missing", address_completeness "Incomplete address", prior_orders "Few previous orders", num_items "Order size", is_first_order handled as above (code `FIRST_ORDER`).

## 7. Acceptance (hard — paste outputs)
1. `python ml/generate_history.py` prints overall/COD/PREPAID RTO rates within ±2 points of targets and oracle AUC in 0.78–0.84.
2. After training, `evaluate.sql` ROC AUC between 0.72 and 0.84.
3. `predict_examples.sql` probabilities: **priya 0.60–0.85**, **rahul 0.30–0.55**, **loyal_prepaid < 0.10**. If not, tune ONLY the generator coefficients (not the seed orders), regenerate, retrain, and repeat. Report the final probabilities and the top 3 attributions for priya.
4. Document the exact output column names of `ML.EXPLAIN_PREDICT` (verified by running it) in `ml/README.md` under "For the backend (A2)" together with a copy-paste SQL template for one literal row.
5. `ml/README.md` also documents run order, the final noise value, and how to retrain.
If you cannot run BigQuery (no project/credentials), complete steps 1, 3 (SQL files), 6 and report "BigQuery steps NOT run".

Commits: `feat: synthetic order history generator`, `feat: bigquery ml model and eval export`.
