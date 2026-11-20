# 06 — START HERE (Suraj = Dev A, Nelson = Dev B)

H0 = Fri 20 Nov, 09:55 IST. **Confirm the event's real submission deadline**; if it is earlier than Sat 09:55, shift every row below.

## Clock map
| H | IST | What must be true |
|---|---|---|
| H0 | Fri 09:55 | Kit pushed, both P0 agents running |
| H1 | 10:55 | `p0/backend` + `p0/frontend` merged to main |
| H5 | 14:55 | Ingest works on Cloud Run; voice talks on /voice-lab; Orders list visible — **Claude check-in 1** |
| H10 | 19:55 | Risk+policy, address, voice session, order detail merged — **check-in 2** |
| H12 | 21:55 | **Priya story works end-to-end on Cloud Run** (CP2) — **check-in 3**. If not: apply cut list |
| H16 | Sat 01:55 | Feature freeze (NDR flow done) — **check-in 4** |
| H16–H18 | 01:55–03:55 | Bug bash, record backup video together — **check-in 5 at 03:55** |
| H18–H21 | 04:00–07:00 | Suraj sleeps; Nelson polishes + rehearses on a clean `demo/reset` |
| H21–H22.5 | 07:00–08:30 | Nelson sleeps; Suraj rehearses, checks deploy, deck |
| H22.5–H24 | 08:30–09:55 | Both: 3 timed dress rehearsals, submit with 30 min buffer |

## Step 0 — Suraj, first 10 minutes
```bash
git clone https://github.com/zigma51/rto-shield && cd rto-shield
# unzip rto-shield-kit.zip somewhere, then copy its CONTENTS (incl. hidden .agents folder) into the repo root:
cp -R /path/to/unzipped/rto-shield-kit/. .
ls -A        # must show AGENTS.md, README.md, docs, prompts, .agents
git add -A && git commit -m "chore: add planning kit" && git push -u origin main
```
GitHub → repo → Settings → Collaborators → invite Nelson. Nelson: accept, then `git clone https://github.com/zigma51/rto-shield`.

## Step 1 — One-time Antigravity setup (each person, 5 min)
1. Open the **repo folder** as the workspace. Antigravity reads `AGENTS.md` as rules; our starter message also tells every agent to read it explicitly, so it works either way.
2. Extensions → "Google Cloud Data Agent Kit" → install (Suraj needs this; Nelson optional).
3. Nelson: copy Google's Live API skill into the repo for his agents: from github.com/google-gemini/gemini-skills take `skills/gemini-live-api-dev/` → `.agents/skills/gemini-live-api-dev/`; commit on his first branch.
4. One agent conversation = one branch = one workspace folder. For a second simultaneous agent use a git worktree (commands in `docs/05_BRANCHES.md` section 4) and open that folder as a separate workspace.
5. Workflow per agent: paste the starter message → let it write its **plan first** → skim the plan for (a) files outside your ownership, (b) renamed fields → approve. For UI and data branches the faster model is fine; use the strongest available model for P0, `feat/tools-payments`, `feat/live-client`, `feat/voice-session`.
6. If your build asks whether the agent may run terminal commands, allow it for the repo folder (it must run pytest, npm, git) but don't let it touch anything outside the repo or run `rm -rf`/force-push to main.

## Step 2 — Paste-ready first prompts

### Suraj → branch `p0/backend`
```
git switch -c p0/backend   (do this yourself before prompting)
```
```
You are working on branch p0/backend of the RTO Shield AI repo.
1. Read AGENTS.md and docs/02_CONTRACTS.md fully. Contracts are law.
2. Do ONLY this task: P0 from prompts/P0_scaffold.md — the "Backend" and "Docker / deploy" sections only (NOT the Frontend section; Nelson is doing that on another branch). Follow the "Two runs, two branches" note at the top.
3. You may create/edit ONLY: backend/**, scripts/**, samples/**, Dockerfile, .dockerignore, .gitignore, README.md. Also create the empty folders ml/ and docs/CONTRACT_CHANGES.md (placeholder). Do not create frontend/ files. The Dockerfile may reference frontend/ paths that don't exist yet.
4. Commit early with "wip:"/"feat:" and run `git push -u origin HEAD` every 30 minutes.
5. Before finishing run pytest and `uvicorn app.main:app` (REPO_BACKEND=memory), then report: what you verified (commands), what is NOT done, contract ambiguities.
```
**While it runs (~40 min), Suraj does GCP by hand (prompts/D_data_cloud.md → D1):** project + billing + claim credits (https://g.dev/credits/startup-buildathon-india-2026), enable APIs, Firestore (asia-south1), BigQuery dataset `rto_shield`, Secret Manager secrets, paid-tier AI Studio key (check `gemini-3.8-live` and `gemini-3.8-flash` appear), runtime service-account roles.

### Nelson → branch `p0/frontend`
```
git switch -c p0/frontend   (do this yourself before prompting)
```
```
You are working on branch p0/frontend of the RTO Shield AI repo.
1. Read AGENTS.md and docs/02_CONTRACTS.md fully. Contracts are law.
2. Do ONLY this task: P0 from prompts/P0_scaffold.md — the "Frontend" section only (NOT Backend/Docker; Suraj is doing those on another branch). Follow the "Two runs, two branches" note at the top.
3. You may create/edit ONLY: frontend/**. Put `// OWNER: B` header comments in every stub file. Mock data for local runs can live in frontend/src/lib/mock.ts until the backend lands.
4. Commit early with "wip:"/"feat:" and run `git push -u origin HEAD` every 30 minutes.
5. Before finishing run `npm run build` and `npm run dev`, then report: what you verified, what is NOT done, contract ambiguities.
```
**While it runs, Nelson de-risks voice:** clone Google's `gemini-live-api-examples` (ephemeral-token websocket sample), run it with your AI Studio key, confirm mic → Hindi voice reply on your laptop with headphones. This is the riskiest thing in the project; if it fails, tell Claude immediately.

## Step 3 — Merge P0, then fan out (H1)
Each: `git fetch origin && git rebase origin/main` → checks pass → PR → squash merge. Then:

| Suraj (2 agents) | Nelson (2 agents) |
|---|---|
| `chore/ci` first (20 min, see docs/07_JUDGING.md), then `feat/ingest` (A1) + `feat/seed-data` (D4) | `feat/live-client` (B1) + `feat/ui-core` (C1) |

Use the starter message in `docs/05_BRANCHES.md` §5 with these path lists:

| Branch | Paths the agent may edit |
|---|---|
| `feat/ingest` | `backend/app/repo/**`, `services/{timeline,pipeline}.py`, `routers/{webhooks,orders,demo}.py`, `backend/tests/**`, `data/customer_history.json` |
| `feat/seed-data` | `backend/app/data/**` (pincodes.json, seed_orders.json) |
| `feat/live-client` | `frontend/src/voice/**`, `frontend/src/pages/VoiceLab.tsx`, and the temporary `routers/voice.py` helper |
| `feat/ui-core` | `frontend/src/pages/{Overview,Orders}.tsx`, `frontend/src/components/**`, `frontend/src/lib/**` |
| `feat/risk-policy` | `services/{risk,policy}.py`, tests |
| `feat/data-ml` | `ml/**` |
| `feat/address-intel` | `services/{address,gemini_text}.py`, `routers/address.py`, tests |
| `feat/voice-session` | `services/voice.py`, `routers/voice.py`, `frontend/src/voice/useOrderCall.ts` |
| `feat/order-detail` | `frontend/src/pages/OrderDetail.tsx`, related components |
| `feat/tools-payments` | `tools/executor.py`, `services/payments.py`, `routers/{tools,pay}.py`, payment handler in `routers/webhooks.py`, tests |
| `feat/call-panel` | `frontend/src/components/{CallPanel,PhoneMock}*` |
| `feat/ndr-courier` | `services/courier.py`, courier handler in `routers/webhooks.py`, `routers/metrics.py`, `scripts/simulate.sh` |
| `feat/ui-extra`, `feat/whatsapp-sim`, `feat/impact-metrics` | as in prompts C4 / B4 / D5 |

## Step 4 — How Claude monitors
- Push every 30 min. Then tell me "review <branch>" or wait for the scheduled check-ins (H5, H10, H12, H16, H18).
- I reply with Verdict / findings / a **Fix prompt** — paste that into the same Antigravity conversation on the same branch, push, say "re-review".
- If an agent is stuck for 20 min, send me: the branch name, what you expected, the error text. I'll answer with a fix prompt.

## Step 5 — Scope reality check (2 people, 24h)
Must ship: Priya voice call with tools, payment-callback guardrail, timeline with source labels, Rahul NDR dispute/reattempt (basic), Cloud Run deployment, backup video. Everything marked Tier 2 is optional. If at H10 you are more than 1 hour behind, drop in this order: WhatsApp-sim → Policies editing → early-RTO scenario → runtime BQML (precompute scores) → Maps.
