# Google Cloud Setup & Smoke Test

## Prerequisites
1. Install the Google Cloud CLI (`gcloud` and `bq`).
2. Authenticate both CLI and Application Default Credentials:
   ```bash
   gcloud auth login
   gcloud auth application-default login
   ```
3. Ensure your GCP project exists and has a billing account linked in the Cloud Console.

## 1. Run Idempotent GCP Setup
```bash
PROJECT_ID="<your-project-id>" bash scripts/gcp_setup.sh
```
Optional overrides: `REGION` (default `asia-south1`), `BQ_DATASET` (default `rto_shield`).

The script verifies the project, enables the required APIs (`firestore`, `bigquery`, `run`, `artifactregistry`, `cloudbuild`, `generativelanguage`), creates the Firestore Native database and BigQuery dataset if missing, and grants `roles/datastore.user`, `roles/bigquery.dataEditor`, and `roles/bigquery.jobUser` to the default Compute Engine service account.

At the end, it prints the environment variables to export:
```bash
export GCP_PROJECT="<your-project-id>"
export BQ_DATASET="rto_shield"
export REGION="asia-south1"
```

## 2. Run the Smoke Test
Install backend dependencies (e.g. inside `.venv`) and run:
```bash
GCP_PROJECT="<your-project-id>" python scripts/gcp_smoke.py
```
To also test Gemini, pass `GEMINI_API_KEY`:
```bash
GCP_PROJECT="<your-project-id>" GEMINI_API_KEY="<your-key>" python scripts/gcp_smoke.py
```
Expected output:
- `firestore OK`
- `bigquery OK`
- `gemini OK` (or `gemini SKIPPED (no key)` if `GEMINI_API_KEY` is unset)

## 3. Switch Backend to Firestore
Copy `.env.example` to `.env` (never commit `.env`) and set:
```env
REPO_BACKEND=firestore
GCP_PROJECT=<your-project-id>
```

## Troubleshooting

- **Billing not linked**: Link an active billing account to the project in the Google Cloud Console (`Billing -> Link a billing account`), then re-run `scripts/gcp_setup.sh`. API enablement and Firestore/BigQuery creation require active billing.
- **API not enabled**: Re-run `scripts/gcp_setup.sh`, or run `gcloud services enable firestore.googleapis.com bigquery.googleapis.com --project="$PROJECT_ID"`. Wait ~30 seconds for propagation and re-run `scripts/gcp_smoke.py`.
- **Permission denied**:
  - For local runs, ensure `gcloud auth application-default login` was run with an account that has Owner/Editor (or `roles/datastore.user` + `roles/bigquery.dataEditor` + `roles/bigquery.jobUser`) on the project, and run `gcloud auth application-default set-quota-project "$GCP_PROJECT"` if quota project errors appear.
  - For Cloud Run, ensure `scripts/gcp_setup.sh` completed step `[5/5]` granting roles to `<PROJECT_NUMBER>-compute@developer.gserviceaccount.com`.
