[![CI](https://github.com/zigma51/rto-shield/actions/workflows/ci.yml/badge.svg)](https://github.com/zigma51/rto-shield/actions/workflows/ci.yml)

# RTO Shield AI — Buildathon Starter Kit (plans + prompts, no code)

Drop this folder at the root of your new repo **after** the build starts. `AGENTS.md` is picked up automatically by Antigravity as workspace rules.

## Read order
1. `docs/01_ARCHITECTURE.md` — what we build and why (everyone, 10 min tonight)
2. `docs/02_CONTRACTS.md` — data model, state machine, APIs, agent tools (everyone; frozen at H1)
3. `docs/03_IMPLEMENTATION_PLAN.md` — roles, hour-by-hour plan, checkpoints, cut list
4. `docs/04_DEMO_SCRIPT.md` — 5-minute demo, judging map, Q&A
0. **`docs/06_START_HERE.md` — start here: clock map, first prompts, Antigravity setup**
6. `docs/07_JUDGING.md` — **official weighted rubric and what we change because of it**
5. `docs/05_BRANCHES.md` — **two-person branch plan, file ownership, git commands, Antigravity starter message** (use this to actually start)

## Prompts (paste into Antigravity, one conversation per section)
| Order | File / section | Owner | When |
|---|---|---|---|
| 1 | `prompts/P0_scaffold.md` | P1 | H0 |
| 2 | `prompts/A_backend.md` A1→A4 | P1 | H1→H16 |
| 2 | `prompts/B_ai_voice.md` B1→B4 | P2 | H1→H16 |
| 2 | `prompts/C_frontend.md` C1→C4 | P3 | H1→H16 |
| 2 | `prompts/D_data_cloud.md` D1→D5 | P4 | tonight→H18 |
| checkpoints | `prompts/R_claude_reviews.md` R1–R4 | anyone, in Claude | H6, H12, H16, H18 |

## Agent Skills & Antigravity extensions (from Google's "Data & AI for Businesses" session)
- `.agents/skills/rto-shield-guardrails/SKILL.md` — our own skill. Antigravity loads it automatically when an agent touches executor/policy/payments/webhooks/voice code. Keep it in the repo; mention it in the pitch ("we packaged our guardrails as an Agent Skill").
- Install Google's **Gemini Live API skill** into the repo for P2's agents: copy `skills/gemini-live-api-dev/` from github.com/google-gemini/gemini-skills into `.agents/skills/gemini-live-api-dev/`.
- Install the **Google Cloud Data Agent Kit** extension in Antigravity (Extensions → search "Google Cloud Data Agent Kit"; CLI: `agy plugin install https://github.com/GoogleCloudPlatform/data-agent-kit-plugin`). It gives P4's agent live BigQuery access (inspect tables, run the BQML training/eval SQL, read job errors) for D3/D5.
- Skipped on purpose: AlloyDB Express, ScaNN vector search, AI.EXTRACT() in SQL — they solve product search/review analysis, not our problem, and would mean a second database.

## Tonight (before H0)
- P4: claim the event's Google Cloud credits at https://g.dev/credits/startup-buildathon-india-2026 (link from the session slides) and attach them to the billing account.
- P4: GCP project + billing + APIs + paid AI Studio key + secrets (D1). Read the event T&C on whether code may be written before the start — this kit deliberately contains no application code.
- P2: run Google's official Gemini Live ephemeral-token sample on your own laptop and mic. This is the riskiest dependency; de-risk it tonight.
- Everyone: read docs 01 and 02; bring headphones with a mic; charge a phone for hotspot.

## Run the backend locally
```
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt -r requirements-dev.txt
cd backend && REPO_BACKEND=memory uvicorn app.main:app --reload --port 8000
# tests: cd backend && pytest -q ; lint: ruff check backend
# send a signed sample order: scripts/simulate.sh order samples/order_priya.json   (needs jq, openssl)
```
