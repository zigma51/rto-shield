# D — Data, cloud & pitch prompts (P4)
Always start with: "Read AGENTS.md and docs/02_CONTRACTS.md first."

## D1 — GCP setup (do by hand tonight; ask the agent only to write `scripts/gcp_setup.sh`)
```bash
PROJECT=rto-shield-<suffix>; REGION=asia-south1
gcloud config set project $PROJECT
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com bigquery.googleapis.com secretmanager.googleapis.com logging.googleapis.com \
  generativelanguage.googleapis.com geocoding-backend.googleapis.com addressvalidation.googleapis.com
gcloud firestore databases create --location=$REGION --type=firestore-native
bq --location=asia-south1 mk -d rto_shield
printf "%s" "$GEMINI_API_KEY" | gcloud secrets create GEMINI_API_KEY --data-file=-
printf "%s" "$(openssl rand -hex 24)" | gcloud secrets create WEBHOOK_SECRET --data-file=-
printf "%s" "$(openssl rand -hex 24)" | gcloud secrets create PAYMENT_WEBHOOK_SECRET --data-file=-
# grant the Cloud Run runtime SA: roles/datastore.user, roles/bigquery.jobUser, roles/bigquery.dataViewer, roles/secretmanager.secretAccessor
```
Get the Gemini API key from Google AI Studio on a **paid-tier** project (free tier rate limits will bite during rehearsals). Verify in AI Studio that `gemini-3.8-live` and `gemini-3.8-flash` are listed for your key.

## D2 — Deploy pipeline (H0–H3)
Prompt: "Write `scripts/deploy.sh` that runs `gcloud run deploy rto-shield --source . --region asia-south1 --allow-unauthenticated --min-instances 1 --max-instances 3 --memory 1Gi --cpu 1 --timeout 900 --set-env-vars REPO_BACKEND=firestore,USE_BQML=true,DEMO_MODE=true,GCP_PROJECT=$PROJECT,BQ_DATASET=rto_shield,GEMINI_TEXT_MODEL=gemini-3.8-flash,GEMINI_LIVE_MODEL=gemini-3.8-live --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest,WEBHOOK_SECRET=WEBHOOK_SECRET:latest,PAYMENT_WEBHOOK_SECRET=PAYMENT_WEBHOOK_SECRET:latest`, then sets PUBLIC_BASE_URL to the service URL with `gcloud run services update`. Also write `cloudbuild.yaml` + instructions to create a trigger on push to main. Print the URL at the end."
`--min-instances 1` avoids cold starts during judging. Deploy the P0 skeleton by H3 so every later merge is just a redeploy.

## D3 — Synthetic history + BigQuery ML risk model (H1–H10)
(With the Data Agent Kit extension installed, tell the agent: "Use the Data Agent Kit BigQuery tools to create the tables, train, and check results directly.")
Prompt:
"Create `ml/generate_history.py` (numpy/pandas, seed 42) producing 20,000 historical Indian D2C orders over 6 months with exactly these feature columns (must match backend `risk.compute_features`): payment_mode (COD 70% / PREPAID 25% / PARTIAL_COD 5%), order_value_inr (lognormal, ₹299–₹4,999), is_first_order, prior_orders, prior_rto_count, address_completeness (0–1), missing_flat, missing_landmark, pincode_city_mismatch, pincode_rto_tier (0/1/2), order_hour_ist, num_items, city_tier (1/2/3), plus `order_month` and `label_rto` (1 = RTO).
Generate label_rto with a logistic function so that: overall COD RTO ≈ 24–27%, prepaid RTO ≈ 2%; missing_flat, mismatch, tier-2 pincodes, first orders, prior RTO and late-night orders raise risk; returning customers lower it. Add noise so AUC lands around 0.75–0.82 (not unrealistically perfect).
Write CSV, then `ml/load_and_train.sh` that loads to `rto_shield.order_history` and runs:
CREATE OR REPLACE MODEL `rto_shield.cod_risk_model` OPTIONS(model_type='BOOSTED_TREE_CLASSIFIER', input_label_cols=['label_rto'], data_split_method='CUSTOM', data_split_col='is_eval', enable_global_explain=TRUE, max_iterations=50) AS SELECT * EXCEPT(order_month), order_month >= 6 AS is_eval FROM `rto_shield.order_history`;
Then `ML.EVALUATE` and `ML.GLOBAL_EXPLAIN` queries saving results to `ml/model_eval.json`. Also write `ml/predict_example.sql` using ML.EXPLAIN_PREDICT on one literal row (Priya's features) to confirm latency. Provide `ml/reason_labels.py` dict: feature → human label for reasons."
Give P1 the exact feature names + the predict SQL for A2. If BQML training fails or is slow, fall back to `LOGISTIC_REG` (trains in seconds).

## D4 — Seed data & pincodes (H6–H10)
Prompt: "Create `backend/app/data/pincodes.json` with ~150 real Indian pincodes across Pune, Mumbai, Nagpur, Delhi, Bengaluru, Hyderabad, Jaipur, Lucknow, Patna, Indore, Kochi and a few tier-3 towns, each {city, state, rto_tier 0/1/2}. Include 411038 Kothrud Pune (tier 1) and the pincodes used by seed orders. Create `seed_orders.json`: 30 orders in contract shape with fictional names/phones (+91980000xxxx) spread: 10 LOW READY_TO_SHIP/SHIPPED/DELIVERED, 8 MEDIUM AWAITING_CONFIRMATION, 5 HIGH AWAITING_CALL, 2 VERY_HIGH HELD_FOR_REVIEW, 3 NDR, 2 RTO_INITIATED, plus heroes RS-1042 Priya Deshmukh (HIGH, AWAITING_CALL, address 'Near Ganesh temple, Kothrud, Pune 411038', COD ₹1,499 Kumkumadi Face Oil) and RS-1077 Rahul Verma (MEDIUM, confirmed, OUT_FOR_DELIVERY, COD ₹899, Indore). Each seed order carries a plausible event history with correct sources/actors. Product catalogue: fictional Ayurvedic skincare SKUs."

## D5 — Impact metrics, demo assets, deck (H12–H18)
1. Prompt: "Write `ml/impact.sql` + `ml/build_impact.py` that queries BigQuery history and model predictions and writes `backend/app/data/impact_metrics.json`: (a) model: type, AUC, precision@top-20% risk, top features; (b) RTO rate by predicted band; (c) **simulated** intervention scenario: holdout 20% of HIGH/MEDIUM COD orders untreated; for treated, assume conservative effects (confirmation removes 30% of intent-driven RTO, address fix removes 40% of address-driven RTO, prepaid conversion 12% of HIGH); output treated vs holdout RTO rate and avoided reverse-logistics cost at ₹130/RTO (from our deck's cost model). Every number object has `{value, unit, label}` where label states 'simulated on synthetic data' or 'model evaluation on synthetic holdout'."
2. Demo script owner (`docs/04_DEMO_SCRIPT.md`): run rehearsals, time them.
3. Deck: add slides "What we built in 24h" (MVP architecture diagram + live URL QR), "Google AI in the loop" (actor chips screenshot, AI Studio screenshot, BQML eval), "Guardrails that fired" (POLICY_BLOCKED screenshot). Keep market/business slides from the application deck.
4. Record the backup video (screen + both voices) by H18; keep it offline on 2 laptops.
