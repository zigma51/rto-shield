# 07 — JUDGING RUBRIC (official, shown at kickoff) → what we do about it

The slide footer says "Hack2skill · AI Evaluation": assume an AI reads the **repo** (README, structure, tests, code) as well as humans watching the demo. Both must score well.

| Weight | Criterion | What earns a high score for us | Owner |
|---|---|---|---|
| **30%** | Functional Product & Implementation | Priya + Rahul stories run end-to-end on the Cloud Run URL from a clean `demo/reset`; nothing mocked silently; backup video. | both |
| **20%** | Technical Architecture & Engineering Quality | Contracts, single tool executor, signed idempotent webhooks, repo pattern, typed models, **tests + CI green**, clear README with architecture diagram, no secrets in repo. | Suraj |
| **20%** | Google AI Integration & Implementation Depth | Not just "calls Gemini": Live API with function calling + ephemeral tokens + barge-in; Flash structured output with fallbacks + an address eval script with a score; BigQuery ML boosted tree + `ML.EXPLAIN_PREDICT` reasons; AI Studio prompt iteration; Agent Skills + Data Agent Kit in the build. Documented in `docs/GOOGLE_AI.md`. | Nelson (AI), Suraj (BQML) |
| **15%** | Problem-Solution Alignment | Every feature maps to an RTO cause (intent, address, payment, NDR); impact page with labelled simulated numbers; first 40 s of demo states the problem with a number. | Suraj (pitch) |
| **10%** | UX, Usability & Accessibility | Clear next-action per order; live transcript doubles as captions; keyboard navigable; visible focus; WCAG AA contrast; risk shown with text + icon, never colour alone; Hindi/English UI labels on customer-facing pages (pay page, chat). | Nelson |
| **5%** | Innovation & Differentiation | One-order memory across checkout→call→payment→courier; "Gemini proposes, typed tools decide"; customer-reported NDR disputes. Say it; don't build extra for it. | pitch |

## Consequences for the plan
1. **Do not build stretch features** (innovation is only 5%). Spend spare time on polish, tests and reliability instead.
2. New small branch **`chore/ci`** (Suraj, right after P0, ~20 min): GitHub Actions running `pytest`, `ruff check`, `npm run build`, `npm run lint`, `tsc --noEmit` on every PR. Badge in README.
3. New branch **`docs/final-readme`** (Suraj, H16–H18): judge-facing README (see template below) + `docs/GOOGLE_AI.md`.
4. Accessibility is part of every UI branch's acceptance (rules in `prompts/C_frontend.md`).
5. Guardrail tests (A3) and address eval score (B3) are evidence for engineering quality and AI depth — keep them, show results in README.

## Final README template (for `docs/final-readme`)
1. One-line pitch + live URL + 2-min demo video link + CI badge
2. Problem (3 lines, one number with source) → solution (3 bullets)
3. Screenshot of Order Detail (timeline with actor chips)
4. Architecture diagram (mermaid from 01_ARCHITECTURE) + "MVP vs production" note
5. **Google AI used and how** (table: service → where in code → what it does)
6. Guardrails (list + link to tests)
7. Run locally (memory mode, 3 commands) / deploy (1 command)
8. Tests & evals (how to run, latest results: pytest count, address-eval accuracy, BQML AUC)
9. What is simulated and why (WhatsApp, courier, payment, telephony)
10. Team (Suraj, Nelson — roles)
