# 03 — IMPLEMENTATION PLAN (24 hours, 4 people)

Times are relative: **H0 = build start**. Map them to the real clock on the morning (e.g. H0 = 10:00 → H24 = 10:00 next day). Adjust for the event's own kickoff/mentor sessions on Day 1.

## 1. Roles

| Person | Owns | Prompts |
|---|---|---|
| **P1 — Backend lead / integrator** (strongest backend dev) | FastAPI core, models, repo, webhooks, policy engine, tool executor, simulators, payments. Merges PRs. Guardian of `02_CONTRACTS.md`. | P0, A1–A4 |
| **P2 — AI / voice** | Gemini Live in browser, voice session + prompts, Gemini Flash address extraction, WhatsApp-sim brain, AI Studio prompt iteration. | B1–B4 |
| **P3 — Frontend** | Merchant Control Tower: Overview, Orders, Order Detail (timeline + call panel + chat panel), NDR, Policies, Impact. | C1–C4 |
| **P4 — Data / cloud / pitch** | GCP project, Secret Manager, Cloud Run deploy pipeline, synthetic history + BigQuery ML, impact metrics, seed data, demo script, deck, backup video. Founder-story owner. | D1–D5 |

Everyone uses **Claude for review** at each checkpoint (prompts in `prompts/R*`). Antigravity agents build.

### How to run Antigravity
- Put this kit at the repo root (so `AGENTS.md` is auto-loaded as workspace rules).
- One Antigravity agent conversation per prompt. Paste the prompt file content. Let it plan → approve plan → build.
- Use the stronger model (e.g. Gemini 4 Carbon / Argon, per your deck) for P0, A3 (executor/policy), B1 (live client); faster model for UI and data tasks.
- Always ask the agent to end with: "what I verified / what's not done".
- Commit small and often. Branch per prompt: `p2/b1-live-client`. P1 merges to `main`; `main` auto-deploys (D2).

## 2. Timeline

| Block | P1 Backend | P2 AI/Voice | P3 Frontend | P4 Data/Cloud/Pitch |
|---|---|---|---|---|
| **Tonight (before H0)** | Read kit. Confirm Python 3.12/Node 20 installed. | Run Google's `gemini-live-api-examples` ephemeral-token sample locally with your key — prove mic→voice works on your laptop. | Read contracts; sketch screens on paper. | Create GCP project, enable APIs, billing, AI Studio key (paid tier), Secret Manager. Check event T&C on pre-written code. |
| **H0–H1** | **P0 scaffold** (everyone watches; contracts freeze at H1) | Help P1 review P0 | Help P1 review P0 | D1 GCP + D2 deploy pipeline start |
| **H1–H5** | A1 models/repo/webhooks/ingest | B1 Live client (standalone page, hardcoded prompt) | C1 shell + Overview + Orders list (memory backend) | D2 deploy pipeline done; D3 synthetic data + BigQuery + BQML |
| **H5–H6** | **Checkpoint 1** (R1): order ingest → appears in UI on Cloud Run; voice talks on standalone page. | | | |
| **H6–H10** | A2 risk + policy + routing (rules first, BQML hook) | B2 voice session service (prompt builder, ephemeral token, tools) + B3 address extraction (Flash) | C2 Order Detail: timeline, risk reasons, actor chips, call panel host | D3 finish BQML + reasons mapping; D4 seed orders + pincodes |
| **H10–H12** | A3 tool executor + payments + test pay page | Wire Live tools → `/api/tools` (with P1) | C3 call panel (live transcript), phone mock, payment link | Integrate BQML into risk.py with P1 |
| **H12** | **Checkpoint 2** (R2): Priya story end-to-end on Cloud Run. If not working → apply cut list now. | | | |
| **H12–H16** | A4 courier sim + NDR + early-RTO | B4 WhatsApp-sim brain + NDR prompt | C4 chat panel, NDR page, Policies, Impact | D5 impact metrics JSON; demo script; deck updates (MVP slide, screenshots) |
| **H16** | **Feature freeze** + R3 full review. Only bug fixes after this. | | | |
| **H16–H19** | Bug bash from R3; demo reset reliability | Prompt tuning in AI Studio; Hindi rehearsal | Polish, empty/loading states, labels "simulated" | Record **backup video** of full story by H18 |
| **H19–H20** | Sleep rotation: two people sleep 2h while two rehearse, then swap. | | | |
| **H20–H23** | 3 full dress rehearsals on the deployed URL from a clean `demo/reset`, timed. Q&A drill (`04_DEMO_SCRIPT.md`). | | | |
| **H23–H24** | Submit. Buffer. | | | |

## 3. Checkpoint acceptance tests

**Checkpoint 1 (H6)**
- [ ] `curl` signed order to Cloud Run `/webhooks/orders` → 200; same event again → `duplicate: true`.
- [ ] Order visible in Orders list on deployed URL within 3s.
- [ ] B1 page: speak Hindi, Gemini Live answers in voice; transcripts display; interruption works.

**Checkpoint 2 (H12) — Priya story**
- [ ] `POST /api/demo/reset` → RS-1042 is HIGH with ≥3 reasons incl. missing flat/landmark.
- [ ] Call Priya: disclosure line spoken; agent asks only about risky items; address read back; `update_address` lands on timeline (customer_reported).
- [ ] `send_prepaid_offer` → link shows in phone mock; state does NOT change until test payment page "Pay" clicked → `PAYMENT_CONFIRMED` → `READY_TO_SHIP`.
- [ ] Try to make agent mark paid without paying → no state change (guardrail).
- [ ] Policy blocked event visible when trying an un-approved offer.

**Freeze (H16) — full story**
- [ ] Rahul NDR flow incl. dispute + reattempt; second NDR + fast-forward → early RTO.
- [ ] MEDIUM order: WhatsApp-sim reply "haan bhej do, but flat no. B-204 hai" → intent confirmed + address updated in one message.
- [ ] Policies page edit (raise HIGH threshold) → new order routes differently.
- [ ] Impact page renders with "simulated" labels.
- [ ] Demo reset works 3 times in a row.

## 4. Cut list (apply in this order if behind)
1. Maps API validation → pincodes.json only.
2. Policies page editing → read-only.
3. Second NDR/early-RTO scenario → mention verbally.
4. BQML at runtime → precompute ML scores for seed orders in BigQuery, store on order; live orders rules-only (still show BQML in Impact/Model page).
5. WhatsApp-sim → keep only voice.
6. **Never cut**: Priya voice call with tools, payment-callback guardrail, timeline with source labels, Cloud Run deployment.

## 5. Stretch (only if freeze checklist is green before H14)
- Razorpay test-mode payment link + webhook (replace test page).
- Marathi call.
- Inbound "WISMO" voice: customer asks "mera order kab aayega?" → agent answers from timeline, refuses to invent ETA.
- ADK agent wrapper for tools (matches deck's ADK claim) — only if someone is idle.

## 6. Git & environments
- `main` = deployable. Cloud Build trigger on push → Cloud Run `rto-shield` (asia-south1).
- Secrets in Secret Manager, mounted as env: `GEMINI_API_KEY`, `WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_SECRET`.
- Local: `REPO_BACKEND=memory USE_BQML=false uvicorn app.main:app --reload` + `npm run dev` (Vite proxy `/api`, `/webhooks`, `/pay` → :8000).
