#!/usr/bin/env bash
# OWNER: A
# Idempotent GCP setup for RTO Shield AI (APIs, Firestore, BigQuery, IAM).
set -euo pipefail

if ! command -v gcloud >/dev/null 2>&1; then
  echo "ERROR: gcloud CLI not found in PATH." >&2
  exit 1
fi

if ! command -v bq >/dev/null 2>&1; then
  echo "ERROR: bq CLI not found in PATH." >&2
  exit 1
fi

if [[ -z "${PROJECT_ID:-}" ]]; then
  echo "ERROR: PROJECT_ID environment variable is required." >&2
  exit 1
fi

REGION="${REGION:-asia-south1}"
BQ_DATASET="${BQ_DATASET:-rto_shield}"

if ! PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)' 2>/dev/null)"; then
  echo "ERROR: GCP project '$PROJECT_ID' does not exist or is not accessible." >&2
  exit 1
fi

gcloud config set project "$PROJECT_ID" >/dev/null 2>&1
echo "[1/5] Project verified and selected: $PROJECT_ID (number: $PROJECT_NUMBER)"

gcloud services enable \
  firestore.googleapis.com \
  bigquery.googleapis.com \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  generativelanguage.googleapis.com \
  --project="$PROJECT_ID" >/dev/null
echo "[2/5] Enabled required GCP APIs"

if gcloud firestore databases describe --project="$PROJECT_ID" --database="(default)" >/dev/null 2>&1; then
  echo "[3/5] Firestore database already exists in $PROJECT_ID (skipped)"
else
  gcloud firestore databases create --project="$PROJECT_ID" --location="$REGION" --type=firestore-native >/dev/null
  echo "[3/5] Created Firestore native database in $REGION"
fi

if bq --project_id="$PROJECT_ID" show --dataset "$PROJECT_ID:$BQ_DATASET" >/dev/null 2>&1; then
  echo "[4/5] BigQuery dataset $PROJECT_ID:$BQ_DATASET already exists (skipped)"
else
  bq --location="$REGION" mk --dataset "$PROJECT_ID:$BQ_DATASET" >/dev/null
  echo "[4/5] Created BigQuery dataset $PROJECT_ID:$BQ_DATASET in $REGION"
fi

SA_MEMBER="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
for role in roles/datastore.user roles/bigquery.dataEditor roles/bigquery.jobUser; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" \
    --member="$SA_MEMBER" \
    --role="$role" \
    --condition=None >/dev/null
done
echo "[5/5] Granted IAM roles to $SA_MEMBER"

echo "export GCP_PROJECT=$PROJECT_ID"
echo "export BQ_DATASET=$BQ_DATASET"
echo "export REGION=$REGION"
