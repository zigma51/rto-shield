# 08 — ANTIGRAVITY: EXACT PROMPTS & MODELS (copy-paste)

## Model choice
Use the **strongest model** Antigravity offers for planning and anything touching payments, voice, or the data contracts. Use the **fastest model** for UI polish, data loading and boilerplate. If you can't tell model names apart, pick the one labelled most capable for planning.

| Branch | Model | Why |
|---|---|---|
| `p0/backend` | Strongest | Creates the contracts-as-code skeleton everyone depends on |
| `p0/frontend` | Fast | Scaffolding, routes, types |
| `chore/ci` | Fast | Config files |
| `feat/ingest` | Strongest | Idempotent webhooks, order lifecycle |
| `feat/seed-data` | Fast | Data files |
| `feat/live-client` | Strongest | Live audio + tool-call loop |
| `feat/ui-core` | Fast | Tables, cards, pages |
| `feat/risk-policy` | Strongest | State machine + guardrails |
| `feat/data-ml` | Fast | SQL + scripts |
| `feat/address-intel` | Fast | Prompt + parser |
| `feat/voice-session` | Strongest | Prompt builder + tool routing |
| `feat/order-detail` | Fast | UI |
| `feat/tools-payments` | Strongest | Executor, payment callback guardrails |
| `feat/call-panel` | Fast | UI |
| `feat/ndr-courier` | Strongest | Courier state machine |

## Before EVERY prompt (both of you)
1. In the Antigravity terminal: `git switch <branch>` and check `git status` is clean.
2. Open a **new** agent conversation for each branch. Don't reuse a chat from another branch.
3. Make sure the repo folder is the workspace (so `AGENTS.md` loads).
4. Paste the prompt below. Review the plan it writes before approving. Reject any plan that edits files outside the listed paths.

## Prompt 1 — `p0/backend` (Suraj, strongest model)
```
You are on branch p0/backend. Execute prompts/P0_backend.md exactly.
Read prompts/00_AGENT_RULES.md first and follow it. Do not deviate from the spec; if anything is ambiguous, pick the simplest option and list it under Assumptions.
Write your plan as a checklist of the files in Step 1, then implement, then run every command in the Verify step and paste real output.
```

## Prompt 2 — `p0/frontend` (Nelson, fast model)
```
You are on branch p0/frontend. Execute prompts/P0_frontend.md exactly.
Read prompts/00_AGENT_RULES.md first and follow it. Do not deviate from the spec; if anything is ambiguous, pick the simplest option and list it under Assumptions.
Write your plan as a checklist of the files in Step 3, then implement, then run every command in the Verify step and paste real output.
```

## Prompt 3 — `chore/ci` (Suraj, fast model, after both P0 merges)
```
You are working on branch chore/ci of the RTO Shield AI repo.
1. Read AGENTS.md and docs/07_JUDGING.md.
2. Do ONLY this: create .github/workflows/ci.yml that runs on every pull request and push to main:
   - backend job: setup Python 3.12, pip install -r backend/requirements.txt -r requirements-dev.txt, ruff check backend, pytest -q backend
   - frontend job: setup Node 20, npm ci in frontend, npm run lint, npm run typecheck, npm run build
   Add a CI badge line to the top of README.md.
3. Edit ONLY .github/**, README.md (badge line only).
4. Commit "chore: add CI", push `git push -u origin HEAD`, then open a PR to main and report whether the CI run is green (paste failing step output if not).
```

## Prompt 4 — `feat/ingest` (Suraj, strongest model)
```
You are working on branch feat/ingest of the RTO Shield AI repo.
1. Read AGENTS.md, docs/02_CONTRACTS.md (sections 1, 2, 4, 5, 6) and docs/07_JUDGING.md.
2. Do ONLY task A1 from prompts/A_backend.md (section "A1 — Ingest & order lifecycle core"). Note the webhook HMAC and idempotency rules in AGENTS.md section 5.
3. Edit ONLY: backend/app/repo/**, backend/app/services/timeline.py, backend/app/services/pipeline.py, backend/app/routers/webhooks.py, backend/app/routers/orders.py, backend/app/routers/demo.py, backend/app/data/customer_history.json, backend/tests/**.
4. Every public function gets a one-line docstring. Tests: ingest happy path, duplicate event, reset. `ruff check` and `pytest -q` must pass.
5. Address and risk are not your job yet: call their interfaces through stubs only.
6. Commit "feat: order ingest", push `git push -u origin HEAD` at least every 30 minutes.
7. Final report: verified commands + results, not done, needs from others.
```

## Prompt 5 — `feat/seed-data` (Suraj, fast model, second agent)
```
You are working on branch feat/seed-data of the RTO Shield AI repo.
1. Read AGENTS.md and docs/02_CONTRACTS.md section 8.
2. Do ONLY task D4 from prompts/D_data_cloud.md (section "D4 — Seed data & pincodes").
3. Edit ONLY backend/app/data/pincodes.json and backend/app/data/seed_orders.json. Nothing else.
4. Validate: seed_orders.json parses, every order has a valid state and matching band, the two hero orders RS-1042 and RS-1077 exist. Show the validation command you ran and its output.
5. Commit "feat: seed data", push `git push -u origin HEAD`. Report anything not done.
```

## Prompt 6 — `feat/live-client` (Nelson, strongest model)
```
You are working on branch feat/live-client of the RTO Shield AI repo.
1. Read AGENTS.md, docs/02_CONTRACTS.md section 6 (voice + tool endpoints) and section 7 (tools).
2. Do ONLY task B1 from prompts/B_ai_voice.md (section "B1 — Standalone Gemini Live voice client"). Use the gemini-live-api-dev skill in .agents/skills/ if present.
3. Edit ONLY frontend/src/voice/**, frontend/src/pages/VoiceLab.tsx, and backend/app/routers/voice.py (temporary test endpoint only).
4. Never put an API key in frontend code. Ephemeral tokens only.
5. Accessibility: transcript region is aria-live="polite"; Start/Stop buttons have labels.
6. Acceptance: npm run build passes; grep dist for the key string finds nothing; report what you tested live (Hindi reply latency, barge-in) and what you could not test.
7. Commit "feat: live voice client", push `git push -u origin HEAD`.
```

## Prompt 7 — `feat/ui-core` (Nelson, fast model, second agent)
```
You are working on branch feat/ui-core of the RTO Shield AI repo.
1. Read AGENTS.md, docs/02_CONTRACTS.md section 6 (dashboard API), and the Accessibility paragraph in prompts/C_frontend.md.
2. Do ONLY task C1 from prompts/C_frontend.md ("C1 — Shell, Overview, Orders list").
3. Edit ONLY frontend/src/pages/Overview.tsx, frontend/src/pages/Orders.tsx, frontend/src/components/**, frontend/src/lib/**.
4. Use the contract types from frontend/src/lib/types.ts. Do not invent fields.
5. Run npm run lint, npm run typecheck, npm run build. All must pass.
6. Commit "feat: overview and orders UI", push `git push -u origin HEAD`.
```

## After each branch is pushed
Tell Claude (me): **"review <branch>"**. I'll reply with a verdict, findings, and a fix prompt. Paste the fix prompt into the **same** Antigravity conversation, push, then say "re-review".

## Merge rule
Squash-merge into `main` after CI is green. Then `git switch main && git pull` before starting the next branch.
