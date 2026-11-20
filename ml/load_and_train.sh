#!/usr/bin/env bash
set -euo pipefail

: "${GCP_PROJECT:?GCP_PROJECT must be set}"
BQ_DATASET="${BQ_DATASET:-rto_shield}"
export PROJECT="${GCP_PROJECT}"
export DATASET="${BQ_DATASET}"

python ml/generate_history.py --rows 20000 --seed 42 --noise 2.95 --out ml/data/order_history.csv

bq --project_id="${GCP_PROJECT}" load \
  --source_format=CSV \
  --skip_leading_rows=1 \
  --replace \
  "${BQ_DATASET}.order_history" \
  ml/data/order_history.csv \
  payment_mode:STRING,order_value_inr:INT64,is_first_order:INT64,prior_orders:INT64,prior_rto_count:INT64,address_completeness:FLOAT64,missing_flat:INT64,missing_landmark:INT64,pincode_city_mismatch:INT64,pincode_rto_tier:INT64,order_hour_ist:INT64,num_items:INT64,city_tier:INT64,order_month:INT64,label_rto:INT64

envsubst < ml/sql/train_model.sql | bq --project_id="${GCP_PROJECT}" query --use_legacy_sql=false
envsubst < ml/sql/evaluate.sql | bq --project_id="${GCP_PROJECT}" query --use_legacy_sql=false
envsubst < ml/sql/global_explain.sql | bq --project_id="${GCP_PROJECT}" query --use_legacy_sql=false
envsubst < ml/sql/predict_examples.sql | bq --project_id="${GCP_PROJECT}" query --use_legacy_sql=false

python ml/export_eval.py
