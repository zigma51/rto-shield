# R — Review prompts for Claude (run at each checkpoint)

How: in Claude (claude.ai project or Claude Code), attach/point to the repo (or zip `backend/app`, `frontend/src`, `docs/`) and paste the prompt. Fix CRITICAL items before moving on; log the rest.

---
## R1 — Checkpoint 1 (H6): contract conformance
"You are reviewing a 24h hackathon MVP. `docs/02_CONTRACTS.md` is the source of truth. Check `backend/app/models.py`, all routers and `frontend/src/lib/types.ts` + `api.ts` against it. List every mismatch in field name, enum value, endpoint path, method, or response shape as a table (file, line, contract says, code says, severity). Then check: webhook HMAC uses the raw body and constant-time compare; idempotency is atomic in Firestore; memory repo and Firestore repo behave the same for list ordering. Do not suggest refactors or new features. Output: CRITICAL (breaks integration), HIGH, LOW."

## R2 — Checkpoint 2 (H12): guardrails & the hero flow
"Review `tools/executor.py`, `services/policy.py`, `services/payments.py`, `routers/webhooks.py`, `services/voice.py` and `frontend/src/voice/*`. Verify, citing code: (1) payment status can become PAID only in the payment webhook handler; (2) every tool success/refusal writes a timeline event with correct source/actor; (3) update_address requires readback; (4) offers are validated against policy and band; (5) the READY rule matches contracts section 3 exactly; (6) no API key reaches the browser and ephemeral tokens are single-use; (7) tool responses are sent back to Live with the matching call id; (8) the system instruction contains the disclosure line and forbids inventing ETA/payment. Then walk through the Priya story step by step and name any step that could fail live and how to harden it in <30 min. No new features."

## R3 — Feature freeze (H16): demo-risk review
"We present in ~6 hours. Review the repo for demo-breaking risks only: unhandled exceptions in request paths, Gemini/BigQuery calls without timeouts or fallbacks, polling that could hammer Firestore, race conditions between voice tool calls and polling, demo reset leaving stale state, UI states that show raw JSON errors, any text in the UI that over-claims (real customers, real WhatsApp, real savings). Produce a prioritised fix list, each item ≤30 min, with the exact file and change."

## R4 — Pitch review (H18)
Paste the demo script + deck outline + official rubric (Functional Product 30%, Technical Architecture & Engineering Quality 20%, Google AI Integration Depth 20%, Problem-Solution Alignment 15%, UX/Usability/Accessibility 10%, Innovation 5%) and ask:
"Act as a jury of a Google-hosted startup buildathon (one technical, one investor). Score each criterion 1–10 with one sentence why, list the 5 hardest questions you'd ask, and rewrite our 60-second opening to be sharper. Flag any claim we cannot back with what's on screen."

## Debug template (any time)
"Context: RTO Shield MVP (FastAPI + React + Gemini Live). Contracts in docs/02_CONTRACTS.md. Expected: <...>. Actual: <...>. Logs: <paste>. Relevant files: <paste>. Give the most likely root cause and the smallest fix. Do not refactor."
