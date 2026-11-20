# Contract change proposals (append below)

## Applied clarifications

- `POST /api/voice/{interaction_id}/transcript`: accepts `TranscriptAppend` (`{"items": [{"role": ..., "text": ..., "ts": ...}]}`) only (always a list, even for a single item).
- `Repo.bump_counter(self, at_least: int) -> None`: added to `backend/app/repo/base.py`, `MemoryRepo`, and `FirestoreRepo` so `POST /api/demo/reset` can advance the order-id counter above the highest seeded order id.
- 2026-11-20 (W5 — `feat/risk-rescore`): Added `RiskChange` model and optional `Order.risk_history: list[RiskChange] = []` (mirrored in `frontend/src/lib/types.ts`) plus `RISK_RESCORED` timeline event type to support live risk re-scoring and change history.
- Policy gates (COD release and offer eligibility) use the highest band an order has had; the displayed badge shows the current band.
