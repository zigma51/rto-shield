# 05 — BRANCH PLAN (2 developers, parallel Antigravity agents, Claude monitors)

**Dev A = Suraj: backend brain + data/cloud.** **Dev B = Nelson: voice/AI + frontend.** (Start with `docs/06_START_HERE.md`.) Names are placeholders; swap lanes if you prefer, but keep each branch owned by one person.

Why this works: P0 creates EVERY file in the layout as a stub with an `# OWNER:` header, and pre-registers all routers in `main.py`. After that, each branch only fills in files it owns, so merges rarely conflict.

## 1. File ownership (hard rule — agents must not edit files owned by the other dev)

| Area | Paths | Owner |
|---|---|---|
| Contracts, models | `docs/*`, `backend/app/models.py`, `backend/app/main.py`, `backend/app/config.py` | **A** (changes only via `docs/CONTRACT_CHANGES.md` proposal) |
| Repo, ingest, orders | `backend/app/repo/*`, `services/timeline.py`, `services/pipeline.py`, `routers/{webhooks,orders,demo,policy,metrics}.py` | A |
| Risk, policy, tools, payments, courier | `services/{risk,policy,payments,courier}.py`, `tools/executor.py`, `routers/{tools,pay}.py` | A |
| Data, ML, deploy | `backend/app/data/*`, `ml/*`, `scripts/*`, `Dockerfile`, `cloudbuild.yaml` | A |
| Address + text AI | `services/{address,gemini_text}.py`, `routers/address.py` | B |
| Voice + chat brains | `services/{voice,whatsapp}.py`, `routers/{voice,messages}.py` | B |
| Entire frontend | `frontend/**` | B |

Frontend is all B, so B should keep UI branches small. If B is overloaded at H10, A takes `feat/ui-extra` (it only reads APIs).

## 2. Branches, in merge order

Tier 1 = must ship. Tier 2 = only if Tier 1 is green at H12. Prompts live in `prompts/`.

| # | Branch | Owner | Prompt | Tier | Merge by | Depends on |
|---|---|---|---|---|---|---|
| 1 | `p0/backend` | A | P0 (Backend + Docker + scripts sections only) | 1 | H1 | — |
| 2 | `p0/frontend` | B | P0 (Frontend section only) | 1 | H1 | — (runs at same time as #1; different folders) |
| 2b | `chore/ci` | A | `docs/07_JUDGING.md` §Consequences 2 | 1 | H2 | #1, #2 |
| 3 | `feat/ingest` | A | A1 | 1 | H5 | #1 |
| 4 | `feat/seed-data` | A | D4 | 1 | H6 | #1 |
| 5 | `feat/live-client` | B | B1 | 1 | H5 | #2 |
| 6 | `feat/ui-core` | B | C1 | 1 | H6 | #2 |
| 7 | `feat/risk-policy` | A | A2 | 1 | H10 | #3 |
| 8 | `feat/data-ml` | A | D3 (ml/ folder only; runtime hook added in #7 or a fix branch) | 1 | H10 | GCP set up |
| 9 | `feat/address-intel` | B | B3 | 1 | H10 | #4 |
| 10 | `feat/voice-session` | B | B2 | 1 | H10 | #5, #7 |
| 11 | `feat/order-detail` | B | C2 | 1 | H10 | #6, #3 |
| 12 | `feat/tools-payments` | A | A3 | 1 | H12 | #7 |
| 13 | `feat/call-panel` | B | C3 | 1 | H12 | #10, #11 |
| **CP2** | **Priya story works on Cloud Run** | both | R2 review | | **H12** | |
| 14 | `feat/ndr-courier` | A | A4 | 1 | H16 | #12 |
| 15 | `feat/ui-extra` | B | C4 minus WhatsApp drawer: NDR page, Impact (static JSON ok), Policies (read-only ok) | 2 | H16 | #14 |
| 16 | `feat/whatsapp-sim` | B | B4 + WhatsApp drawer from C4 | 2 | H16 | #12 |
| 17 | `feat/impact-metrics` | A | D5 part 1 (impact.sql + JSON) | 2 | H16 | #8 |
| 18 | `docs/final-readme` | A | `docs/07_JUDGING.md` README template | 1 | H18 | all Tier 1 |
| — | `fix/<short-name>` | either | from my review replies | — | anytime | — |

Each dev can run **two Antigravity agents at once** on different branches using git worktrees (section 4). Typical pairs: A runs #3 + #4, then #7 + #8, then #12 alone (use the strongest model); B runs #5 + #6, then #9 + #10 + #11, then #13.

## 3. Rules of the road
1. **Never commit to `main` directly** except P0 merges. Everything else is a branch + PR.
2. **Push every 30 minutes**, even half-done: `git add -A && git commit -m "wip: <what>" && git push -u origin HEAD`. Claude can only review what is pushed — it cannot see your Antigravity chat.
3. **Before opening a PR**: `git fetch origin && git rebase origin/main`, then `cd backend && pytest -q` and/or `cd frontend && npm run build` must pass.
4. **Merge yourself (squash)** after checks pass, then delete the branch. Exceptions that wait for a Claude review reply (~10 min): `feat/tools-payments`, `feat/voice-session`.
5. **Main auto-deploys** to Cloud Run via the Cloud Build trigger (Dev A owns this). Don't merge something that fails to start.
6. **Contract change needed?** Don't edit `models.py` or `docs/02_CONTRACTS.md` yourself if you're B. Tell A in chat, A decides, A merges to main, B rebases.
7. **Stuck for 20 minutes** on one problem → stop, push, and paste the debug template from `prompts/R_claude_reviews.md` to Claude.

## 4. Git commands

```bash
# one-time (Dev A creates the GitHub repo; add Dev B as collaborator; make the repo public OR connect GitHub to Claude, see section 6)
git clone <repo-url> rto-shield && cd rto-shield

# start a branch (always from fresh main)
git fetch origin && git switch -c feat/ingest origin/main

# second agent at the same time = second folder, same repo
git worktree add ../rto-seed-data -b feat/seed-data origin/main
# open ../rto-seed-data as its own Antigravity workspace

# ship a branch
git fetch origin && git rebase origin/main
git push -u origin HEAD --force-with-lease
gh pr create --base main --fill && gh pr merge --squash --delete-branch   # or use the GitHub UI
git worktree remove ../rto-seed-data                                      # if you used one
```

## 5. Starter message for every Antigravity agent (fill the <…>)

```
You are working on branch <branch-name> of the RTO Shield AI repo.
1. Read AGENTS.md and docs/02_CONTRACTS.md fully. Contracts are law.
2. Do ONLY this task: <prompt id> from prompts/<file>.md (section "<heading>"). <extra instruction if any>
3. You may create/edit ONLY these paths: <paths from the ownership table>. If you need a change elsewhere, stop and list it under "Needs from others" in your final report.
4. Commit early and often with messages starting "wip:" or "feat:". Run `git push -u origin HEAD` at least every 30 minutes.
5. Before finishing run the relevant tests/build and then report: what you verified (with commands), what is NOT done, and any contract ambiguities.
```

## 6. How Claude monitors (and what it can't do)

- Claude can read the repo only after GitHub is connected in claude.ai settings (or the repo is public, read-only). Then say **"review <branch>"** and Claude will fetch the branch, diff it against `main` and the contracts, run what it can, and reply in this format:
  - **Verdict:** OK to merge / merge after fixes / do not merge
  - **Critical / High / Low** findings with file + line
  - **Fix prompt for Antigravity:** a ready-to-paste block, scoped to that branch and its owned paths
- Claude does not see Antigravity conversations, only pushed code. It does not run in the background by itself; it checks when you ask, or at scheduled check-ins if you want them (suggested: H5, H10, H12, H16, H18 — tell Claude your real H0).
- Fallback with no repo access: paste the output of `git diff origin/main...HEAD --stat` plus the files you want checked.

## 7. First 5 minutes
1. A: create repo, push the kit (docs, prompts, AGENTS.md, `.agents/`), invite B.
2. A: `git switch -c p0/backend`; B: `git switch -c p0/frontend`; each runs their half of P0 in Antigravity **now**.
3. When both are merged (target H1), both `git fetch && git switch -c <next branch> origin/main` and start.
