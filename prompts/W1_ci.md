# W1-CI — Continuous integration (Suraj, branch `chore/ci`, fast model, ~20 min)
Start only after BOTH `p0/backend` and `p0/frontend` are merged to main.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b, `docs/07_JUDGING.md`.

## Allowed paths
`.github/workflows/ci.yml`, `README.md` (one badge line at the very top only).

## Create `.github/workflows/ci.yml` (exact)
```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.12", cache: pip }
      - run: pip install -r backend/requirements.txt -r requirements-dev.txt
      - run: ruff check backend
      - run: cd backend && pytest -q
        env: { REPO_BACKEND: memory }
  frontend:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: frontend } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20", cache: npm, cache-dependency-path: frontend/package-lock.json }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run build
```
## README badge (first line of README.md)
`[![CI](https://github.com/zigma51/rto-shield/actions/workflows/ci.yml/badge.svg)](https://github.com/zigma51/rto-shield/actions/workflows/ci.yml)`

## Verify
- Locally: `ruff check backend && (cd backend && pytest -q) && (cd frontend && npm ci && npm run lint && npm run typecheck && npm run build)` — paste output.
- Push, open a PR to main (`gh pr create --fill` or GitHub UI), report whether both CI jobs are green. If red, paste the failing step log and STOP (do not edit app code on this branch).

Commit: `chore: add CI workflow`.
