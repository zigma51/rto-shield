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

## Prompts 3–7 (same pattern: one new chat per branch, paste the block)
Template — replace BRANCH and SPEC:
```
You are on branch BRANCH. Execute prompts/SPEC exactly.
Read prompts/00_AGENT_RULES.md first and follow it. Do not deviate from the spec; if anything is ambiguous, pick the simplest option and list it under Assumptions.
Write your plan as a checklist mirroring the spec's numbered sections, then implement, then run every command in the Verify section and paste real output.
```
| # | Who | BRANCH | SPEC | Model | Start when |
|---|---|---|---|---|---|
| 3 | Suraj | `chore/ci` | `W1_ci.md` | fast | both P0 merged |
| 4 | Suraj | `feat/ingest` | `W1_ingest.md` | strongest | P0 backend merged (start right after CI prompt is pasted, in a worktree) |
| 5 | Suraj | `feat/seed-data` | `W1_seed_data.md` | fast | P0 backend merged (worktree) |
| 6 | Nelson | `feat/live-client` | `W1_live_client.md` | strongest | P0 merged; GEMINI_API_KEY exported in the backend shell |
| 7 | Nelson | `feat/ui-core` | `W1_ui_core.md` | fast | P0 frontend merged (worktree) |
| 8 | Suraj | `feat/data-ml` | `W1_data_ml.md` | fast (switch to strongest if its AUC/calibration loop stalls) | **now** — independent, touches only `ml/` (BigQuery steps need GCP set up) |
| 9 | Nelson | `feat/address-intel` | `W1_address_intel.md` | fast | P0 backend merged |

Worktree for a second agent: `git worktree add ../rto-<short> -b <branch> origin/main` then open `../rto-<short>` as its own Antigravity workspace.

Specs for later branches (risk/policy, address, voice session, order detail, tools/payments, call panel, NDR) will be added as `W2_*.md` before you need them.

## After each branch is pushed
Tell Claude (me): **"review <branch>"**. I'll reply with a verdict, findings, and a fix prompt. Paste the fix prompt into the **same** Antigravity conversation, push, then say "re-review".

## Merge rule
Squash-merge into `main` after CI is green. Then `git switch main && git pull` before starting the next branch.
