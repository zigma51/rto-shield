# RTO Shield AI

RTO Shield AI reduces Return-to-Origin (RTO) losses on Cash-on-Delivery (COD) orders for Indian D2C brands.

## The problem

Cash-on-Delivery accounts for a large share of Indian D2C orders, and COD return rates sit around a quarter of orders compared with roughly 2% for prepaid orders. Each returned shipment costs forward shipping, reverse shipping, packaging, and blocked inventory. Brands today handle checkout verification, WhatsApp follow-ups, voice calls, and courier Non-Delivery Reports (NDRs) in separate tools with no shared order state or audit trail.

## What it does

Every order flows through one pipeline: signed webhook -> address analysis -> risk score -> risk-band routing -> typed backend tools -> payment callback -> courier events and NDR recovery. All state changes land on a single order timeline in the Merchant Control Tower.

**Prevent (Priya — order `RS-1042`)**
- Priya places a ₹1,499 COD order as a first-time customer with an incomplete address ("Near Ganesh temple, Kothrud, Pune 411038", missing flat and building).
- Address analysis extracts fields and flags missing `flat_house` and `building`; the risk engine scores the order HIGH and routes it to `AWAITING_CALL`.
- A Gemini Live voice call in Hindi confirms intent, reads back and saves the corrected address via `update_address`, and sends a merchant-approved prepaid offer via `send_prepaid_offer`.
- Payment stays `LINK_SENT` until the signed `/webhooks/payment` callback confirms `SUCCESS`, which sets `PAID` and moves the order to `READY_TO_SHIP`.

**Recover (Rahul — order `RS-1077`)**
- Rahul's ₹899 COD order is `OUT_FOR_DELIVERY` when a simulated courier webhook reports an `NDR` (`CUSTOMER_UNAVAILABLE`), opening an `NdrCase` (`courier_reported`).
- The merchant starts an `NDR_RECOVERY` call (or simulated WhatsApp chat) to ask whether the courier visited or called.
- `record_ndr_statement` stores Rahul's response as `customer_reported` (not proof), and `request_reattempt` logs `DISPUTE_FILED` ("Attempt disputed (customer-reported)") plus `REATTEMPT_REQUESTED` with his preferred slot.
- If a second NDR arrives with no customer statement and `early_rto_enabled` is true, policy triggers `EARLY_RTO_REQUESTED` and transitions the order to `RTO_INITIATED`.

## Principle

**Gemini proposes; typed tools, merchant policy and the audit trail decide.**

| Component | Decides | Repo location |
|---|---|---|
| Gemini (Live and Flash) | Extract address fields, classify replies, hold voice/chat conversations, write call summaries | `backend/app/services/voice.py`, `backend/app/services/whatsapp.py`, `backend/app/services/address.py`, `backend/app/services/gemini_text.py` |
| Typed tools and policy engine | Every customer-facing state mutation, readback/pincode checks, offer eligibility, COD band rules, READY rule | `backend/app/tools/executor.py`, `backend/app/services/policy.py` |
| Payment provider callback | The only path that sets `payment.status = PAID` (HMAC-verified webhook) | `backend/app/routers/webhooks.py`, `backend/app/services/payments.py` |
| Timeline | Immutable event log with `channel`, `source`, `actor`, and `simulated` flag | `backend/app/services/timeline.py` |

## Google technology used

| Google product | Role in RTO Shield AI | Where in the repo |
|---|---|---|
| Gemini Live API | Real-time Hindi/English browser voice calls (`gemini-3.8-live`) using backend-minted single-use ephemeral tokens and tool calling | `backend/app/services/voice.py`, `backend/app/routers/voice.py`, `frontend/src/voice/LiveCall.ts`, `frontend/src/voice/audio.ts` |
| Gemini Flash / text family | Structured JSON address extraction, WhatsApp reply classification and drafting, and post-call summaries (`gemini-3.8-flash` with retry, backoff, and model fallback via `GEMINI_TEXT_MODELS`) | `backend/app/services/gemini_text.py`, `backend/app/services/address.py`, `backend/app/services/whatsapp.py`, `backend/app/services/voice.py` |
| BigQuery ML | `BOOSTED_TREE_CLASSIFIER` (`cod_risk_model`) trained on 20,000 synthetic orders; queried via `ML.PREDICT` with a 3s timeout and blended with rules | `ml/sql/train_model.sql`, `ml/generate_history.py`, `ml/load_and_train.sh`, `backend/app/services/risk.py` |
| Cloud Firestore | Native-mode persistence for `merchants`, `orders`, `events`, `interactions`, `idempotency`, and `payment_links` (swappable with `memory_repo.py`) | `backend/app/repo/base.py`, `backend/app/repo/firestore_repo.py`, `backend/app/repo/memory_repo.py` |
| Cloud Run | Single container serving the FastAPI API and built React frontend in `asia-south1` | `Dockerfile`, `scripts/deploy.sh`, `backend/app/main.py` |
| Secret Manager | Stores `GEMINI_API_KEY`, `WEBHOOK_SECRET`, and `PAYMENT_WEBHOOK_SECRET` mounted into Cloud Run | `scripts/deploy.sh` |
| Cloud Build | Builds the multi-stage container image via `gcloud run deploy --source .` | `Dockerfile`, `scripts/deploy.sh` |

## Architecture

```mermaid
flowchart LR
  UI["Merchant Control Tower (React)"]
  CHAT["Customer Chat & Pay Page (Simulated)"]
  API["FastAPI on Cloud Run"]
  FS[("Firestore / Memory Repo")]
  BQ[("BigQuery ML")]
  FL["Gemini Text / Flash"]
  LV["Gemini Live API"]

  UI -- "REST + 2s poll" --> API
  CHAT -- "POST messages & pay callback" --> API
  API -- "read / write orders & events" --> FS
  API -- "ML.PREDICT (3s timeout)" --> BQ
  API -- "extract, classify, summarise" --> FL
  UI -- "POST /api/voice/session" --> API
  API -- "ephemeral token" --> UI
  UI <== "WebSocket audio" ==> LV
  LV -- "toolCall via browser" --> UI
  UI -- "POST /api/tools/:name" --> API
```

For the order state machine, risk blend formula, and per-tool policy checks, see [docs/ARCHITECTURE_OVERVIEW.md](docs/ARCHITECTURE_OVERVIEW.md). For a walkthrough of the live app, see [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

## What is real and what is simulated

| Capability | Status | Details |
|---|---|---|
| Signed webhooks and idempotency | Real | HMAC-SHA256 verification (`X-RTO-Signature`) and `event_id` deduplication on `/webhooks/orders`, `/webhooks/courier`, `/webhooks/payment` |
| Risk scoring and BigQuery ML | Real (synthetic data) | Rules engine + BigQuery ML `BOOSTED_TREE_CLASSIFIER` trained on 20,000 synthetic orders; holdout month ROC AUC is `0.8249` (`ml/model_eval.json`) |
| Gemini Live and Flash calls | Real | Live ephemeral-token voice sessions, tool calling, structured JSON address extraction, reply classification, call summaries (deterministic fallbacks when key is absent) |
| Policy checks and audit timeline | Real | Single `tools/executor.py` gatekeeper, `POLICY_BLOCKED` events, payment-callback-only `PAID` transitions |
| WhatsApp channel | Simulated | In-app `/customer/:id` chat screen backed by `services/whatsapp.py` and the same tool executor |
| Courier events and dispatch | Simulated | `/api/sim/courier`, `scripts/simulate.sh`, and `DISPATCH` action emit signed courier events with `simulated: true` |
| Payment page | Simulated | Server-rendered `/pay/:link_id` page with Pay / Fail buttons that emit a signed `/webhooks/payment` callback |
| Impact metrics | Simulated | Static assumptions in `backend/app/data/impact_metrics.json`, labelled as simulated in the UI |

## Run it locally

Runs with zero cloud credentials using `REPO_BACKEND=memory`. Copy `.env.example` to `.env` and set any values you need; variable names are `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL`, `GEMINI_TEXT_MODELS`, `GEMINI_LIVE_MODEL`, `GCP_PROJECT`, `REPO_BACKEND`, `BQ_DATASET`, `USE_BQML`, `WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `PUBLIC_BASE_URL`, and `DEMO_MODE`.

```bash
# Backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt -r requirements-dev.txt
cd backend && REPO_BACKEND=memory uvicorn app.main:app --reload --port 8000
```

```bash
# Frontend (second terminal)
cd frontend && npm ci && npm run dev
```

Reset seed data (32 orders including Priya `RS-1042` and Rahul `RS-1077`) or spawn fresh hero orders via the top bar (**Reset demo**, **New order**) or curl:

```bash
curl -sS -X POST http://localhost:8000/api/demo/reset
curl -sS -X POST http://localhost:8000/api/demo/new-order -H "Content-Type: application/json" -d '{"template":"PRIYA_HERO"}'
curl -sS -X POST http://localhost:8000/api/demo/new-order -H "Content-Type: application/json" -d '{"template":"RAHUL_NDR_HERO"}'
```

## Deploy

Deployment targets a single Cloud Run service (`rto-shield`) in `asia-south1` using Secret Manager and Cloud Build:

```bash
export PROJECT_ID="<your-project-id>"
export GEMINI_API_KEY="<your-gemini-api-key>"
bash scripts/deploy.sh
bash scripts/post_deploy_check.sh <deployed-url>
```

Full prerequisites, rollback steps, and troubleshooting are in [docs/DEPLOY.md](docs/DEPLOY.md).

## Tests and quality

```bash
ruff check backend
cd backend && REPO_BACKEND=memory pytest -q
cd frontend && npm run lint && npm run typecheck && npm run build
```

The backend suite contains **103 tests** (`pytest --collect-only -q`) covering health and contract shapes, signed webhook HMAC and idempotency, order ingest and address parsing/eval (`address_eval.py`), rules and BQML risk scoring, policy routing and escalation, all 9 tool executor guardrails, payment callbacks, courier transitions and early RTO, WhatsApp-sim, Gemini text retries/fallbacks, voice sessions, demo endpoints, and metrics.

## Repository map

```text
backend/     FastAPI app, models, Firestore/memory repos, services, typed tool executor, pytest suite
frontend/    React + Vite + TypeScript + Tailwind Control Tower, customer chat, Gemini Live client
ml/          Synthetic order generator (20k rows), BigQuery ML training/eval SQL, model_eval.json
scripts/     GCP setup, Cloud Run deploy, post-deploy verification, signed webhook simulator
samples/     Sample incoming order JSON payloads for local webhook testing
docs/        Architecture, frozen contracts, deployment guide, architecture overview, demo guide
prompts/     Agent task specifications used during the build
```

## Known limits and next steps

- WhatsApp, courier webhooks, payment checkout, and voice telephony are simulated (browser mic instead of PSTN); production requires Meta WhatsApp Business API, courier partner webhooks, Razorpay/Cashfree integration, and a SIP/telephony bridge.
- BigQuery ML is trained on synthetic data; real merchants need historical order/NDR data and per-merchant calibration.
- Single-merchant demo (`kesar-demo`) with no authentication or RBAC; production requires multi-tenant auth, TRAI DLT template registration, and customer consent/quiet-hours enforcement before outbound contact.
- Impact numbers are assumptions; merchant pilots are required to measure actual RTO reduction and prepaid conversion lift.
