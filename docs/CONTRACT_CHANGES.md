# Contract change proposals (append below)

## Applied clarifications

- `POST /api/voice/{interaction_id}/transcript`: accepts `TranscriptAppend` (`{"items": [{"role": ..., "text": ..., "ts": ...}]}`) only (always a list, even for a single item).
- `Repo.bump_counter(self, at_least: int) -> None`: added to `backend/app/repo/base.py`, `MemoryRepo`, and `FirestoreRepo` so `POST /api/demo/reset` can advance the order-id counter above the highest seeded order id.
