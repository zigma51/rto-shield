# AGENTS.md — RTO Shield AI (Buildathon MVP)

You are a coding agent on a 24-hour hackathon team (ZeroGravity, 2 developers: Suraj = Dev A, Nelson = Dev B). Read this file and `prompts/00_AGENT_RULES.md` fully before any task. These rules override your defaults.

## 1. What we are building (one paragraph)
RTO Shield AI reduces Return-to-Origin (RTO) on Cash-on-Delivery orders for Indian D2C brands. A merchant order arrives by signed webhook, is normalised into ONE order record, scored for COD risk (BigQuery ML + rules, with human-readable reasons), and routed on a risk ladder (LOW / MEDIUM / HIGH / VERY_HIGH). MEDIUM gets a WhatsApp-style confirmation (simulated channel, Gemini Flash understands replies). HIGH gets a real-time Gemini Live voice call in Hindi/English that confirms intent, fixes the address and offers a prepaid incentive through typed backend tools. After dispatch, simulated courier NDR events trigger a recovery conversation, a customer-reported dispute and a reattempt request. Everything lands on one order timeline shown in a Merchant Control Tower.

**Design principle (say it in code comments too): Gemini proposes; typed tools, merchant policy and the audit trail decide.**

## 2. Source of truth
- `docs/02_CONTRACTS.md` is LAW. Field names, enum values, endpoint paths, tool names and JSON shapes must match it exactly. Do NOT rename, add required fields or change enums. If you think a contract must change, STOP and write the proposal in `docs/CONTRACT_CHANGES.md` for the human lead; continue with the existing contract.
- `docs/01_ARCHITECTURE.md` explains the why. `docs/03_IMPLEMENTATION_PLAN.md` explains who builds what, when.

## 3. Stack (fixed — do not substitute)
- Backend: Python 3.12, FastAPI, Pydantic v2, uvicorn. `google-genai` SDK (>= 2.3.0) ONLY — never `google-generativeai` (deprecated). `google-cloud-firestore`, `google-cloud-bigquery`, `httpx`.
- Frontend: React (version installed by the Vite react-ts template) + Vite + TypeScript + Tailwind CSS v4 (@tailwindcss/vite) + lucide-react + recharts. `@google/genai` (>= 2.3.0) for Gemini Live in the browser. No other UI kit unless told.
- Models (read from env, never hard-code in logic):
  - `GEMINI_TEXT_MODEL` default `gemini-3.8-flash` (extraction, classification, summaries)
  - `GEMINI_LIVE_MODEL` default `gemini-3.8-live` (voice)
- Data: Firestore (Native mode) for live state; BigQuery for history + BigQuery ML risk model.
- Deploy: ONE Cloud Run service (FastAPI serves the built React app from `/` and APIs from `/api` and `/webhooks`). Region `asia-south1`.

## 4. Repository layout (create exactly this)
```
backend/
  app/
    main.py            # FastAPI app, routers, static files
    config.py          # Settings from env (pydantic-settings)
    models.py          # Pydantic models = CONTRACTS section 2
    repo/              # base.py (interface), firestore_repo.py, memory_repo.py
    services/          # risk.py, address.py, policy.py, timeline.py, payments.py, courier.py, whatsapp.py, voice.py, gemini_text.py
    tools/             # executor.py — the ONLY place customer-facing actions mutate orders
    routers/           # webhooks.py, orders.py, tools.py, voice.py, messages.py, policy.py, metrics.py, demo.py, pay.py
    data/              # pincodes.json, seed_orders.json, impact_metrics.json
  tests/
  requirements.txt
frontend/
  src/ (pages/, components/, lib/api.ts, lib/types.ts, voice/)
ml/                    # synthetic data generator, BigQuery load + BQML SQL
scripts/               # deploy.sh, seed.sh, simulate.sh
Dockerfile             # multi-stage: build frontend, then python runtime
docs/
```

## 5. Coding rules
1. Every state change to an order goes through `services/timeline.py::append_event(...)` AND writes a `TimelineEvent` with the correct `source` and `actor` (see contracts). No silent mutations.
2. Every customer-facing action (confirm intent, update address, send payment link, record NDR statement, request reattempt, early-RTO) is executed ONLY by `tools/executor.py`, which first runs `services/policy.py` checks. Voice, WhatsApp-sim and dashboard buttons all call the same executor.
3. Payment status becomes `PAID` ONLY inside the payment-callback webhook handler. Never because a model or customer said "I paid".
4. Customer statements are stored with `source = "customer_reported"`. Courier events with `source = "courier_reported"`. Simulator-generated events with `simulated = true`.
5. Repository pattern: all persistence through `repo/base.py` interface. `REPO_BACKEND=memory` must work with zero cloud credentials so frontend and voice devs can run locally.
6. Gemini calls: use structured output (`response_mime_type="application/json"` + `response_schema`) for every extraction/classification. Wrap in try/except with a deterministic fallback; never let a Gemini failure 500 an API.
7. Never put API keys in frontend code. The browser gets only short-lived Live API ephemeral tokens from `POST /api/voice/session`.
8. Webhooks verify `X-RTO-Signature` (HMAC-SHA256 hex of raw body with `WEBHOOK_SECRET`) and dedupe by `event_id`.
9. Log with Python `logging` as JSON lines (Cloud Logging parses them). Include `order_id` and `event_type`.
10. Small, readable files. Type hints everywhere. No premature abstractions, no auth framework, no Pub/Sub in MVP code (it is in the target architecture only).
11. Use only fictional names, brands and phone numbers in seed data. Demo merchant: "Kesar & Co. Ayurveda" (fictional). Currency INR, display as ₹1,499.
12. When you finish a task: run the app, exercise your feature, list what you verified and what is NOT done. Do not claim untested work is done.

## 6. Env vars
`GEMINI_API_KEY`, `GEMINI_TEXT_MODEL`, `GEMINI_LIVE_MODEL`, `GCP_PROJECT`, `REPO_BACKEND` (`firestore`|`memory`), `BQ_DATASET` (default `rto_shield`), `USE_BQML` (`true`|`false`), `WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `PUBLIC_BASE_URL`, `MAPS_API_KEY` (optional), `DEMO_MODE` (`true`).

## 7. Definition of done for any feature
Works on Cloud Run URL (not just localhost), shows up on the order timeline with correct source label, has a happy-path test or a curl in `scripts/simulate.sh`, and does not break `POST /api/demo/reset`.

## 7b. Judged on code quality too (see docs/07_JUDGING.md)
- An AI evaluator may read this repo. Keep functions small, typed, docstring on every public function (one line is fine), no dead code, no commented-out blocks, no TODOs left in merged code except `TODO(stretch)`.
- Backend must pass `ruff check` and `pytest`; frontend must pass `npm run lint`, `tsc --noEmit`, `npm run build`. CI runs these on every PR.
- Every new endpoint or tool gets at least one test.
- UI must be accessible: semantic HTML, every button/input has a label or aria-label, keyboard reachable with visible focus, WCAG AA contrast, status never conveyed by colour alone.
- Never commit secrets, `.env` files or keys. Commit messages: plain conventional style (`feat:`, `fix:`, `chore:`), no trailers.

## 8. Branches and file ownership (two developers)
- Work happens on a feature branch named in `docs/05_BRANCHES.md`. Never commit to `main`.
- Edit ONLY the paths owned by your branch (table in `docs/05_BRANCHES.md` section 1). Dev A owns models, repo, risk, policy, tools, payments, courier, data, ml, scripts, deploy. Dev B owns address/voice/whatsapp services and routers, and all of `frontend/`. If you need a change in a file you don't own, do not make it: list it under "Needs from others" in your final report.
- Every file in the layout starts with a header comment `# OWNER: A` or `# OWNER: B` (`// OWNER: B` in TypeScript). Keep it.
- Commit early (`wip:` / `feat:`) and `git push -u origin HEAD` at least every 30 minutes so the reviewer can see your work.
