#!/usr/bin/env bash
# OWNER: A
# Deploy RTO Shield AI (React + FastAPI) to Cloud Run in asia-south1.
set -euo pipefail

if [[ -z "${PROJECT_ID:-}" ]]; then
  echo "ERROR: PROJECT_ID is required." >&2
  exit 1
fi
if [[ -z "${GEMINI_API_KEY:-}" ]]; then
  echo "ERROR: GEMINI_API_KEY is required." >&2
  exit 1
fi
if ! command -v gcloud >/dev/null 2>&1; then
  echo "ERROR: gcloud CLI not found in PATH." >&2
  exit 1
fi

REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-rto-shield}"
BQ_DATASET="${BQ_DATASET:-rto_shield}"
USE_BQML="${USE_BQML:-false}"
GEMINI_TEXT_MODEL="${GEMINI_TEXT_MODEL:-}"
GEMINI_LIVE_MODEL="${GEMINI_LIVE_MODEL:-}"

if [[ -z "${WEBHOOK_SECRET:-}" ]]; then
  WEBHOOK_SECRET="$(openssl rand -hex 16)"
  echo "WEBHOOK_SECRET: generated"
fi
if [[ -z "${PAYMENT_WEBHOOK_SECRET:-}" ]]; then
  PAYMENT_WEBHOOK_SECRET="$(openssl rand -hex 16)"
  echo "PAYMENT_WEBHOOK_SECRET: generated"
fi

gcloud config set project "$PROJECT_ID" >/dev/null 2>&1
echo "[1/5] Validated inputs and selected project $PROJECT_ID"

gcloud services enable secretmanager.googleapis.com --project="$PROJECT_ID" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
SA_MEMBER="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

ensure_secret() {
  local name="$1"
  local value="$2"
  if ! gcloud secrets describe "$name" --project="$PROJECT_ID" >/dev/null 2>&1; then
    gcloud secrets create "$name" --replication-policy="automatic" --project="$PROJECT_ID" >/dev/null
  fi
  printf '%s' "$value" | gcloud secrets versions add "$name" --data-file=- --project="$PROJECT_ID" >/dev/null
  gcloud secrets add-iam-policy-binding "$name" \
    --project="$PROJECT_ID" \
    --member="$SA_MEMBER" \
    --role="roles/secretmanager.secretAccessor" \
    --condition=None >/dev/null
}

ensure_secret "rto-gemini-api-key" "$GEMINI_API_KEY"
ensure_secret "rto-webhook-secret" "$WEBHOOK_SECRET"
ensure_secret "rto-payment-webhook-secret" "$PAYMENT_WEBHOOK_SECRET"
echo "[2/5] Stored secrets in Secret Manager and granted accessor role"

ENV_VARS="REPO_BACKEND=firestore,GCP_PROJECT=$PROJECT_ID,BQ_DATASET=$BQ_DATASET,USE_BQML=$USE_BQML,DEMO_MODE=true"
if [[ -n "$GEMINI_TEXT_MODEL" ]]; then
  ENV_VARS="${ENV_VARS},GEMINI_TEXT_MODEL=${GEMINI_TEXT_MODEL}"
fi
if [[ -n "$GEMINI_LIVE_MODEL" ]]; then
  ENV_VARS="${ENV_VARS},GEMINI_LIVE_MODEL=${GEMINI_LIVE_MODEL}"
fi

echo "[3/5] Deploying $SERVICE to Cloud Run ($REGION)..."
gcloud run deploy "$SERVICE" --source . --region "$REGION" --allow-unauthenticated \
  --cpu 1 --memory 1Gi --min-instances 1 --max-instances 3 --concurrency 40 --timeout 300 \
  --set-env-vars "$ENV_VARS" \
  --set-secrets "GEMINI_API_KEY=rto-gemini-api-key:latest,WEBHOOK_SECRET=rto-webhook-secret:latest,PAYMENT_WEBHOOK_SECRET=rto-payment-webhook-secret:latest"

SERVICE_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
gcloud run services update "$SERVICE" --region "$REGION" --update-env-vars "PUBLIC_BASE_URL=$SERVICE_URL" >/dev/null
echo "[4/5] Updated PUBLIC_BASE_URL to $SERVICE_URL"

echo "[5/5] Deployed: $SERVICE_URL"
echo "Next: bash scripts/post_deploy_check.sh $SERVICE_URL"
