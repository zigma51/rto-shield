# P0 — Scaffold the repo (P1 runs this at H0; ~45 min)

Read `AGENTS.md`, `docs/01_ARCHITECTURE.md` and `docs/02_CONTRACTS.md` completely before planning.

## Two runs, two branches
This prompt is run twice at the same time: Dev A on branch `p0/backend` does ONLY the "Backend" and "Docker / deploy" sections; Dev B on branch `p0/frontend` does ONLY the "Frontend" section. They touch different folders, so there is no conflict.
**Both**: create EVERY file listed in AGENTS.md section 4 for your side as a stub with a header comment `# OWNER: A` (or `B`) per `docs/05_BRANCHES.md` section 1 (`// OWNER: B` in TypeScript), so later branches only fill in files they own. Backend: `main.py` must already include ALL routers (including voice, messages, tools, pay, demo, metrics, policy, address) so no later branch edits `main.py`.

## Task
Create the full project skeleton described in AGENTS.md section 4 so four people can work in parallel immediately. Implement contracts as code; implement logic only as stubs unless stated.

### Backend
1. `backend/requirements.txt`: fastapi, uvicorn[standard], pydantic>=2, pydantic-settings, google-genai>=2.3.0, google-cloud-firestore, google-cloud-bigquery, httpx, python-multipart, pytest.
2. `app/config.py`: Settings with every env var in AGENTS.md section 6, sensible local defaults (`REPO_BACKEND=memory`, `USE_BQML=false`, `DEMO_MODE=true`, `WEBHOOK_SECRET=dev-secret`, `PAYMENT_WEBHOOK_SECRET=dev-pay-secret`, `PUBLIC_BASE_URL=http://localhost:8000`).
3. `app/models.py`: ALL enums and models from CONTRACTS sections 1–2 plus `IncomingOrder`, `ToolResult`, request/response models for every endpoint in section 6. Exact field names.
4. `app/repo/base.py`: abstract `Repo` with: `get_order, list_orders(state, band, limit), save_order, append_event, list_events, save_interaction, get_interaction, list_interactions, get_policy, save_policy, check_and_mark_idempotent(event_id, kind) -> bool, save_payment_link, get_payment_link, reset_all`.
   `memory_repo.py`: full working in-memory implementation (dicts, thread-safe lock).
   `firestore_repo.py`: full implementation using collections in CONTRACTS section 5 (use a Firestore transaction for idempotency).
   `get_repo()` dependency chooses by `REPO_BACKEND`.
5. `app/services/timeline.py`: `append_event(repo, order_id, type, title, channel, source, actor, detail={}, simulated=False) -> TimelineEvent` (generates event_id, ts) and also updates `order.updated_at`.
6. Routers with every endpoint from CONTRACTS section 6. Webhooks: implement HMAC verification helper `verify_signature(raw_body, header, secret)` and idempotency now (real). Everything else returns stub data matching the response shape, marked `# TODO(A1..A4/B2..B4)` with the prompt id that will implement it.
7. `app/main.py`: include routers; `/api/health`; serve `frontend/dist` as static at `/` with SPA fallback (any non-`/api`, non-`/webhooks`, non-`/pay` path → index.html). Startup: if memory repo and DEMO_MODE, seed default `MerchantPolicy` for `kesar-demo`:
   thresholds medium 0.35 / high 0.60 / very_high 0.85; allow_cod_bands [LOW, MEDIUM, HIGH]; offers: `PREPAID50` (₹50 off prepaid, min_band MEDIUM), `PREPAID100` (₹100 off, min_band HIGH), `PARTIAL199` (pay ₹199 advance, rest COD, min_band HIGH); quiet hours 21:00–09:00 IST; early_rto_enabled true after 2 attempts; disclosure: "Namaste! Main Kesar & Co. ki taraf se ek AI assistant bol rahi hoon, yeh call aapke order ki confirmation ke liye hai."
8. `tests/test_webhooks.py`: signature valid/invalid, duplicate event.
9. `scripts/simulate.sh`: bash+openssl functions `send_order <json-file>`, `send_courier <order_id> <status> [reason]` that sign bodies with `WEBHOOK_SECRET` and POST to `${BASE_URL:-http://localhost:8000}`. Include `samples/order_priya.json`.

### Frontend
1. Vite React TS + Tailwind + lucide-react + recharts + react-router-dom. `@google/genai` installed.
2. `src/lib/types.ts`: TypeScript mirrors of every contract model/enum (exact names).
3. `src/lib/api.ts`: typed fetch functions for every endpoint; `usePoll(fn, ms=2000)` hook.
4. Routes + empty pages: `/` Overview, `/orders`, `/orders/:id`, `/ndr`, `/policies`, `/impact`, `/voice-lab` (for B1). Left sidebar nav, brand "RTO Shield AI", merchant switcher showing "Kesar & Co. Ayurveda (demo)". A persistent small banner: "Demo environment · synthetic orders · simulated courier & payment events".
5. `vite.config.ts` proxy `/api`, `/webhooks`, `/pay` → `http://localhost:8000`.

### Docker / deploy
- Root `Dockerfile`: stage 1 node:20 builds frontend; stage 2 python:3.12-slim installs backend reqs, copies `backend/` and `frontend/dist`, runs `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}` from `backend/`.
- `.dockerignore`, `.gitignore`, `README.md` with local run commands.

## Acceptance
- `cd backend && REPO_BACKEND=memory uvicorn app.main:app` starts; `/api/health` ok; `pytest` passes.
- `cd frontend && npm run dev` shows the shell with all nav pages.
- `docker build .` succeeds.
- `scripts/simulate.sh` sends Priya's order and gets 200 (stub response).
Report: file tree, what is real vs stub, any contract ambiguities you found (do not resolve them yourself — list them).
