# W2-DEPLOY (A5) — Cloud Run deploy script + post-deploy check (Suraj, branch `chore/deploy`, fast model, medium effort, ~1.5 h)
Goal: one command deploys the whole app (React build + FastAPI) to Cloud Run in `asia-south1`, and one command proves the live URL works. Deploy EARLY and often — the judged product must run on a public URL, and the microphone needs HTTPS (Cloud Run provides it).
Prerequisites already done: GCP project exists, `scripts/gcp_setup.sh` was run (APIs incl. Cloud Run, Cloud Build, Artifact Registry, Firestore, BigQuery enabled; default compute service account has Firestore and BigQuery roles).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §6 (env vars), `Dockerfile`, `.dockerignore`, `backend/app/main.py`, `backend/app/config.py`, `scripts/gcp_setup.sh`, `scripts/simulate.sh`, `docs/GCP.md`.

## Allowed paths
`scripts/deploy.sh`, `scripts/post_deploy_check.sh`, `scripts/simulate.sh` (only §4), `docs/DEPLOY.md`, `Dockerfile` and `.dockerignore` (only if a verified build error forces a minimal fix; explain it). Nothing else. Never write secrets into any file; never print secret values.

## 1. `scripts/deploy.sh` (bash, `set -euo pipefail`, re-runnable)
Inputs: `PROJECT_ID` (required), `REGION` (default `asia-south1`), `SERVICE` (default `rto-shield`), `BQ_DATASET` (default `rto_shield`), `USE_BQML` (default `false`), `GEMINI_TEXT_MODEL`, `GEMINI_LIVE_MODEL` (both optional: only pass them to the service when set in the environment), and secrets read from the CALLER's environment: `GEMINI_API_KEY` (required), `WEBHOOK_SECRET` and `PAYMENT_WEBHOOK_SECRET` (optional; if unset, generate a random 32-hex-char value with `openssl rand -hex 16` and print "generated" without printing the value).
Steps (print one line per step):
1. Validate inputs; check `gcloud` exists; `gcloud config set project "$PROJECT_ID"`.
2. Secrets: store the three values in Secret Manager (enable `secretmanager.googleapis.com`; create each secret `rto-gemini-api-key`, `rto-webhook-secret`, `rto-payment-webhook-secret` if missing, then add a new version from stdin with `printf '%s' "$VALUE" | gcloud secrets versions add ... --data-file=-`). Grant the default compute service account (`$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')-compute@developer.gserviceaccount.com`) `roles/secretmanager.secretAccessor` on each secret.
3. Deploy from source (Cloud Build builds the repo `Dockerfile`): 
```
gcloud run deploy "$SERVICE" --source . --region "$REGION" --allow-unauthenticated \
  --cpu 1 --memory 1Gi --min-instances 1 --max-instances 3 --concurrency 40 --timeout 300 \
  --set-env-vars "REPO_BACKEND=firestore,GCP_PROJECT=$PROJECT_ID,BQ_DATASET=$BQ_DATASET,USE_BQML=$USE_BQML,DEMO_MODE=true" \
  --set-secrets "GEMINI_API_KEY=rto-gemini-api-key:latest,WEBHOOK_SECRET=rto-webhook-secret:latest,PAYMENT_WEBHOOK_SECRET=rto-payment-webhook-secret:latest"
```
(append `GEMINI_TEXT_MODEL=...` / `GEMINI_LIVE_MODEL=...` to `--set-env-vars` only when set; join with commas, no stray commas).
4. Read the service URL: `gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)'`, then set `PUBLIC_BASE_URL` to it with `gcloud run services update "$SERVICE" --region "$REGION" --update-env-vars PUBLIC_BASE_URL=<url>` (payment links need it). 
5. Print the URL and the exact next command: `bash scripts/post_deploy_check.sh <url>`.
Keep `--min-instances 1` (avoids cold starts during the demo); mention in `docs/DEPLOY.md` that it costs a little credit and how to set it to 0 after the event.

## 2. `scripts/post_deploy_check.sh <base_url>` (bash, uses `curl` and `python3` only — NO `jq`)
Each check prints `PASS`/`FAIL` plus the name; exit 1 if any FAIL:
1. `GET /api/health` → HTTP 200 and body contains `"repo":"firestore"`.
2. `GET /` → HTTP 200 and body contains `<div id="root"`.
3. `POST /api/demo/reset` → body contains `"count"`.
4. `POST /api/demo/new-order` with `{"template":"PRIYA_HERO"}` → body contains `order_id`; remember the id (parse with `python3 -c 'import sys,json; print(json.load(sys.stdin)["order_id"])'`).
5. `GET /api/orders/<id>` → body contains `"events"` and `RISK_SCORED`.
6. `GET /api/metrics/overview` → HTTP 200.
7. `POST /api/voice/test-session` (the Voice Lab ephemeral-token endpoint, see `backend/app/routers/voice.py` for the exact path and method) → HTTP 200 and a body containing `token`; if this check fails with a Gemini error print the status code and the word `GEMINI` but never the response body.
8. `GET /api/orders?limit=1` → HTTP 200.
Use `curl -sS -o /tmp/body -w '%{http_code}'` and `grep -q`. Do not echo response bodies that could contain tokens.

## 3. `docs/DEPLOY.md`
Exact commands in order: export `PROJECT_ID`, `GEMINI_API_KEY`; `bash scripts/deploy.sh`; `bash scripts/post_deploy_check.sh <url>`; how to view logs (`gcloud run services logs read rto-shield --region asia-south1 --limit 50`); how to roll back (`gcloud run services update-traffic ... --to-revisions=<rev>=100`); how to redeploy after a merge; how to turn `USE_BQML=true` on after the BigQuery model exists (`gcloud run services update ... --update-env-vars USE_BQML=true`); a troubleshooting list (build fails, 403 on Firestore → IAM, secrets not readable, URL shows blank page → `frontend/dist` missing from the image, microphone blocked → must use the https URL).

## 4. `scripts/simulate.sh` — remove the `jq` dependency (it breaks on Windows/Git Bash)
Replace each `jq` call with `python3 -c` equivalents that produce the same JSON bodies (order: load the sample JSON and set `event_id` to `evt_<unix time>`; courier: build the same object as today, with `ndr_reason` null when empty). Keep the usage text and the signature function unchanged. Test it against a locally running backend: `bash scripts/simulate.sh order samples/order_priya.json` must print a JSON line with `order_id`, and `bash scripts/simulate.sh courier <that id> NDR CUSTOMER_UNAVAILABLE` must print a JSON line (a 404/409 JSON body is acceptable if the courier endpoint is not implemented yet; paste it).

## Verify (paste real output; do not paste secrets)
```bash
bash -n scripts/deploy.sh && bash -n scripts/post_deploy_check.sh && echo syntax OK
docker build -t rto-shield-local . 2>&1 | tail -5     # only if docker is installed; else say "docker not available"
PROJECT_ID=<id> bash scripts/deploy.sh                # GEMINI_API_KEY must be exported in this terminal
bash scripts/post_deploy_check.sh <printed url>
```
If a Cloud Build or `gcloud run deploy` step fails, paste the exact error lines and stop; do not change IAM beyond the secret accessor role above.
Commits: `chore: cloud run deploy script`, `chore: post deploy check and docs`, `fix: remove jq dependency from simulate script`.
