# Cloud Run Deployment Guide

## Prerequisites
- `scripts/gcp_setup.sh` has already been run for your project (APIs enabled, Firestore Native database and BigQuery dataset created, Compute Engine default service account granted Firestore and BigQuery roles).
- `gcloud` CLI is installed and authenticated (`gcloud auth login`).

## 1. Deploy to Cloud Run
Export the required environment variables and run the deploy script:

```bash
export PROJECT_ID="<your-project-id>"
export GEMINI_API_KEY="<your-gemini-api-key>"
bash scripts/deploy.sh
```

Optional environment variables:
- `REGION` (default `asia-south1`)
- `SERVICE` (default `rto-shield`)
- `BQ_DATASET` (default `rto_shield`)
- `USE_BQML` (default `false`)
- `GEMINI_TEXT_MODEL` / `GEMINI_LIVE_MODEL` (optional overrides)
- `WEBHOOK_SECRET` / `PAYMENT_WEBHOOK_SECRET` (auto-generated with `openssl rand -hex 16` if unset)

## 2. Verify the Live URL
Run the post-deploy check using the URL printed by `scripts/deploy.sh`:

```bash
bash scripts/post_deploy_check.sh <url>
```

All 8 checks should print `PASS`.

## 3. Operations

### View Logs
```bash
gcloud run services logs read rto-shield --region asia-south1 --limit 50
```

### Roll Back to a Previous Revision
List recent revisions and shift 100% traffic to the target revision:
```bash
gcloud run revisions list --service rto-shield --region asia-south1
gcloud run services update-traffic rto-shield --region asia-south1 --to-revisions=<rev>=100
```

### Redeploy After a Merge
Pull the latest changes on your branch and re-run `scripts/deploy.sh`:
```bash
git pull
export PROJECT_ID="<your-project-id>"
export GEMINI_API_KEY="<your-gemini-api-key>"
bash scripts/deploy.sh
```

### Enable BigQuery ML Scoring (`USE_BQML=true`)
Once the BigQuery ML model has been trained in `$BQ_DATASET`, turn it on without rebuilding:
```bash
gcloud run services update rto-shield --region asia-south1 --update-env-vars USE_BQML=true
```

### Scale to Zero After the Event
`scripts/deploy.sh` sets `--min-instances 1` to avoid cold starts during the live demo (this consumes a small amount of Cloud Run credit while idle). After the event, set it to `0`:
```bash
gcloud run services update rto-shield --region asia-south1 --min-instances 0
```

## 4. Troubleshooting

- **Build fails**: Check Cloud Build logs in the GCP Console or run `gcloud builds list --limit=5` and `gcloud builds log <build-id>`. Verify `Dockerfile` and `frontend/` / `backend/` dependencies build cleanly.
- **403 on Firestore**: IAM roles are missing on the default compute service account (`<project-number>-compute@developer.gserviceaccount.com`). Re-run `PROJECT_ID=<id> bash scripts/gcp_setup.sh` to grant `roles/datastore.user`.
- **Secrets not readable**: Ensure `secretmanager.googleapis.com` is enabled and the default compute service account has `roles/secretmanager.secretAccessor` on `rto-gemini-api-key`, `rto-webhook-secret`, and `rto-payment-webhook-secret`. Re-running `scripts/deploy.sh` re-applies these bindings.
- **URL shows blank page**: `frontend/dist` is missing from the container image or failed to copy in `Dockerfile`. Check that the `web` stage in `Dockerfile` ran `npm run build` and copied `/web/dist` to `frontend/dist`.
- **Microphone blocked**: Browsers block `getUserMedia` on plain HTTP (except `localhost`). Always open the Cloud Run `https://...` URL for Voice Lab and live voice calls.
