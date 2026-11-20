# W4-README — Final README and architecture docs (branch `docs/final-readme`, strongest model, medium effort, ~1 h)
Docs only. An AI evaluator may read this repository; the README is the first thing it and the judges see. It must be accurate, concrete and honest about what is simulated.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md`, `docs/01_ARCHITECTURE.md`, `docs/02_CONTRACTS.md`, `docs/DEPLOY.md`, `docs/07_JUDGING.md`, current `README.md`, `ml/README.md`, `.github/workflows/*.yml`, then the code you describe (grep it; do not describe anything you did not find in the repo).

## Allowed paths
`README.md`, `docs/ARCHITECTURE_OVERVIEW.md` (new), `docs/DEMO_GUIDE.md` (new). Do not edit code, contracts, prompts or the `.github` folder. Do NOT add any badge that points at GitHub Actions (CI may not run on this repo); if the current README has one, remove it. No emojis, no marketing adjectives, no claims you cannot point at a file for. Never write a secret, key, project number or personal email anywhere.

## `README.md` structure (in this order; keep it under ~220 lines)
1. **Title + one sentence**: RTO Shield AI reduces Return-to-Origin losses on Cash-on-Delivery orders for Indian D2C brands.
2. **The problem** (3 sentences): COD return rate roughly a quarter of orders versus about 2% for prepaid; cost of a return; tools are fragmented across checkout, WhatsApp, shipping.
3. **What it does**: the two stories in 4 bullets each (Prevent: Priya; Recover: Rahul). Use the product flow: webhook → address analysis → risk score → routing by band → tools → payment callback → courier events / NDR recovery.
4. **Principle**: "Gemini proposes; typed tools, merchant policy and the audit trail decide." Then a short table "Who decides what": Gemini (extract, understand, speak, summarise) / Typed tools + policy (every state change) / Payment provider callback (PAID) / Timeline (audit).
5. **Google technology used**, one row per product with WHERE in the repo: Gemini Live (`gemini-3.8-live`, ephemeral tokens, tool calls; `backend/app/services/voice.py`, `frontend/src/voice/`), Gemini text/Flash family (address extraction, reply classification and writing, call summaries; `backend/app/services/{gemini_text,address,whatsapp}.py`, with retry and model fallback), BigQuery ML boosted-tree risk model (`ml/`, `backend/app/services/risk.py`), Firestore (`backend/app/repo/`), Cloud Run (`Dockerfile`, `scripts/deploy.sh`), Secret Manager, Cloud Build via `gcloud run deploy --source`. Check each row against the code before writing it.
6. **Architecture**: a Mermaid `flowchart` of the components and data flow (browser, FastAPI on Cloud Run, Firestore, BigQuery ML, Gemini Live direct from browser with short-lived token, Gemini text, simulated channels). Valid Mermaid only; keep it under 40 lines.
7. **What is real and what is simulated** (honest table): real = webhooks with HMAC signatures and idempotency, scoring, BigQuery ML, Gemini calls, policy checks, payment callback logic, timeline; simulated = WhatsApp (in-app chat screen), courier events, payment page, impact figures (clearly labelled "simulated"), training data (synthetic, 20,000 orders; AUC from the held-out month as reported in `ml/model_eval.json`).
8. **Run it locally** (memory backend, no cloud needed): exact commands from the repo (`backend` venv + uvicorn, `frontend` npm), `.env` variable NAMES only (point to `.env.example`), how to reset the demo and create the two hero orders.
9. **Deploy**: 5 lines linking to `docs/DEPLOY.md`.
10. **Tests and quality**: the exact commands (`ruff check backend`, `pytest`, `npm run lint`, `tsc`, `npm run build`) and what the test suites cover (count them with `pytest --collect-only -q | tail -1`, report the real number).
11. **Repository map**: a short tree of the top-level folders with one line each.
12. **Known limits and next steps**: honest list (simulated channels, synthetic data, single merchant, no auth, no real telephony; DLT/consent review needed before production; pilots to measure real impact).

## `docs/ARCHITECTURE_OVERVIEW.md`
One page: the order state machine as a Mermaid `stateDiagram-v2` copied faithfully from `docs/02_CONTRACTS.md` §3 and `backend/app/services/policy.py` / `courier.py` (verify the transitions in code), the risk scoring blend and band thresholds (from `risk.py`), and the tool list with the policy checks each tool enforces (from `executor.py`).

## `docs/DEMO_GUIDE.md`
For a judge who opens the live app: 8 numbered click-paths, each with expected result: (1) Overview, (2) Reset demo, (3) Priya order page and the AI call (Hindi), (4) payment link and callback, (5) guardrail ("ask for a discount the merchant did not approve"), (6) Rahul courier simulator → NDR → recovery call, (7) NDR page, (8) Policies and Impact pages. Use only element labels that exist in the UI (grep `frontend/src` for exact button text).

## Verify
Run `grep -n "AIza\|AQ\.\|BEGIN PRIVATE\|@gmail" -r README.md docs` (must print nothing); validate each Mermaid block by pasting it into a `mermaid` fence and confirm no syntax you are unsure of (no `<br/>` inside edge labels, no unescaped parentheses in node labels without quotes); confirm every file path you mention exists with `ls`. Paste the real output.
Commit: `docs: final readme, architecture overview and demo guide`.
