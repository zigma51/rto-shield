# Contract change proposals (append below)

## Applied clarifications

- `POST /api/voice/{interaction_id}/transcript`: accepts `TranscriptAppend` (`{"items": [{"role": ..., "text": ..., "ts": ...}]}`) only (always a list, even for a single item).
