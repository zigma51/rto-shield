# W5 — Live risk re-scoring + change history (branch `feat/risk-rescore`)

Read `prompts/00_AGENT_RULES.md` first. Execute this spec exactly. Unspecified detail: pick the simplest option and list it under Assumptions.

## Overrides for this branch (explicit, from the architect)
- This single branch may edit both Dev A files (models, risk, tools, payments, courier, pipeline) and Dev B files (`frontend/`). Ownership rules in `AGENTS.md` section 8 are waived for the allowed paths below only. Keep each file's `OWNER` header unchanged.
- The additive contract change in section 1 is authorised. Do not write a CONTRACT_CHANGES proposal and stop; apply it and record it as an applied change.

## Goal
Today `risk.score()` runs once, at intake (`services/pipeline.py`). After a call or chat fixes the address, confirms intent or the customer pays, the risk card still shows the old score and reasons. Make the score follow verified new information, keep a stored change history on the order, and show that history on demand in the UI.

Principle (do not break): Gemini proposes; typed tools, merchant policy and the audit trail decide. Re-scoring changes the **badge, score, reasons and history only**. It never changes `order.state`, never routes, never approves anything.

## Read first, in this order
1. `backend/app/models.py` (RiskReason, RiskAssessment, Order, TimelineEvent)
2. `backend/app/services/risk.py` (compute_rules, ml_score, score, band_for)
3. `backend/app/services/pipeline.py` (intake scoring, around the `risk.score(...)` call)
4. `backend/app/tools/executor.py` (`_tool_confirm_intent`, `_tool_update_address`, `_tool_record_ndr_statement`)
5. `backend/app/services/payments.py`, `backend/app/services/courier.py`
6. `frontend/src/components/RiskCard.tsx`, `frontend/src/pages/OrderDetail.tsx`, `frontend/src/lib/types.ts`, `frontend/src/components/Timeline.tsx`
7. `backend/tests/test_risk.py`, `backend/tests/test_e2e_flows.py`, `docs/02_CONTRACTS.md`, `docs/CONTRACT_CHANGES.md`

## Allowed paths
Backend: `backend/app/models.py`, `backend/app/services/risk.py`, `backend/app/services/pipeline.py`, `backend/app/tools/executor.py`, `backend/app/services/payments.py`, `backend/app/services/courier.py`, `backend/tests/test_risk_rescore.py` (new), `backend/tests/test_e2e_flows.py`.
Frontend: `frontend/src/lib/types.ts`, `frontend/src/components/RiskCard.tsx`, `frontend/src/components/RiskHistory.tsx` (new), `frontend/src/pages/OrderDetail.tsx`, `frontend/src/components/Timeline.tsx` (only if it has a per-type icon/label map).
Docs: `docs/02_CONTRACTS.md`, `docs/CONTRACT_CHANGES.md`.
No new dependencies. No new endpoints (the history rides on the existing `GET /api/orders/{id}`).

## 1. Contract (additive only; no required field added)
In `backend/app/models.py` add, before `Order`:

```python
class RiskChange(BaseModel):
    """One entry in an order's risk history."""

    at: str
    trigger: str  # ORDER_RECEIVED, INTENT_CONFIRMED, INTENT_DECLINED, ADDRESS_UPDATED, PAYMENT_CONFIRMED, PAYMENT_FAILED, NDR_RECEIVED, NDR_STATEMENT_RECORDED
    trigger_label: str
    source: Source
    from_score: float | None = None
    from_band: RiskBand | None = None
    to_score: float
    to_band: RiskBand
    method: str
    ml_score: float | None = None
    rules_score: float
    reasons_added: list[RiskReason] = Field(default_factory=list)
    reasons_removed: list[RiskReason] = Field(default_factory=list)
```

On `Order` add `risk_history: list[RiskChange] = Field(default_factory=list)` after `risk`.
Mirror it in `frontend/src/lib/types.ts`: `RiskChange` interface (same field names; `from_score: number | null`, `from_band: RiskBand | null`, `ml_score: number | null`) and `risk_history: RiskChange[]` on `Order`. Document both in `docs/02_CONTRACTS.md` and add a dated entry to `docs/CONTRACT_CHANGES.md`.

## 2. New verified-signal rules (`compute_rules` in `risk.py`)
Add these reasons, using exactly these codes, labels and weights, placed before the `LOYAL_CUSTOMER` block. `is_prepaid` is the existing local.

```python
    if order.intent_status == "CONFIRMED" and not is_prepaid:
        reasons.append(RiskReason(code="INTENT_CONFIRMED", label="Customer confirmed the order", weight=-0.10))
    elif order.intent_status == "DECLINED":
        reasons.append(RiskReason(code="INTENT_DECLINED", label="Customer declined the order", weight=0.20))

    if order.address_status == "CORRECTED" and not is_prepaid:
        reasons.append(RiskReason(code="ADDRESS_CORRECTED", label="Address corrected and read back", weight=-0.05))

    if order.payment.status == "FAILED":
        reasons.append(RiskReason(code="PAYMENT_FAILED", label="Online payment attempt failed", weight=0.10))

    ndr_attempts = len(order.ndr_case.attempts) if order.ndr_case else 0
    if ndr_attempts >= 1:
        reasons.append(RiskReason(code="NDR_ATTEMPTS", label="Failed delivery attempts", weight=round(min(0.10 * ndr_attempts, 0.30), 2)))
    if ndr_attempts >= 2 and order.ndr_case is not None and order.ndr_case.customer_statement is None:
        reasons.append(RiskReason(code="NDR_NO_RESPONSE", label="No customer response after repeat failures", weight=0.10))
```

Do not change any existing rule, weight or baseline. Payment becoming PAID needs no new reason: `order.payment.mode` flips to PREPAID/PARTIAL_COD, so the existing baseline and the `is_prepaid` skips already lower the score. At intake none of the new conditions are true, so intake scores must not change; all existing `test_risk.py` tests must still pass unmodified.

## 3. `ml_score` timeout parameter
Change the signature to `def ml_score(order: Order, timeout: float = _BQ_TIMEOUT_SECONDS) -> float | None:` and use `timeout` in the two places `_BQ_TIMEOUT_SECONDS` is used inside the function. Add module constant `_RESCORE_BQ_TIMEOUT_SECONDS = 2.0`. Behaviour at intake is unchanged.

## 4. `rescore()` in `risk.py`
Add:

```python
def rescore(repo, order_id: str, trigger: str, trigger_label: str, source: Source) -> RiskAssessment | None:
```

Behaviour, in order:
1. `order = repo.get_order(order_id)`. If missing or `order.risk is None`: return None.
2. `policy = repo.get_policy(order.merchant_id)`; if None use `DEFAULT_POLICY` from `app.services.demo_templates`.
3. Compute the new assessment with the same logic as `score()`, but call `ml_score(order, timeout=_RESCORE_BQ_TIMEOUT_SECONDS)`. The model features (payment mode, address completeness, missing flat/landmark) change after contact, so re-running it is correct. If it returns None, fall back to rules only (`method="rules_only"`). Refactor `score()` to share one private helper so there is a single blend formula `0.7*ml + 0.3*rules`. Do not duplicate it.
4. Compare to `order.risk`: `changed = score differs or band differs or set of reason codes differs`. If not changed: return the old assessment, write nothing.
5. If `order.risk_history` is empty, first prepend a synthesised entry from the current `order.risk`: `trigger="ORDER_RECEIVED"`, `trigger_label="Order received"`, `source="model_inferred"`, `from_score=None`, `from_band=None`, `to_*`, `method`, `ml_score`, `rules_score` copied from it, `at=order.risk.scored_at`, reasons_added = its reasons, reasons_removed = [].
6. Append a `RiskChange` for this change: `from_*` = previous assessment, `to_*` = new, `reasons_added` = new reasons whose code is not in the old set, `reasons_removed` = old reasons whose code is not in the new set, `at=timeline.now_iso()`.
7. Set `order.risk = new`, save the order. **Do not touch `order.state`, `order.next_action`, payment, intent or address.**
8. Append timeline event: `type="RISK_RESCORED"`, `title=f"Risk {from_band} {round(from_score*100)}% → {to_band} {round(to_score*100)}%"`, `channel="SYSTEM"`, `source="model_inferred"`, `actor="bigquery-ml"` if `method.startswith("bqml")` else `"rules-engine"`, `detail={"trigger": trigger, "trigger_label": trigger_label, "from_score":..., "to_score":..., "reasons_added": [codes], "reasons_removed": [codes]}`. Log one line `order_id=%s event_type=RISK_RESCORED trigger=%s from=%s to=%s`.
9. Wrap the whole body in try/except Exception: log `rescore_error` with the exception type name and return None. A failed re-score must never fail a tool call, webhook or voice turn.

## 5. Intake history entry (`pipeline.py`)
Where intake saves `order.risk = assessment`, also set `order.risk_history = [RiskChange(at=assessment.scored_at, trigger="ORDER_RECEIVED", trigger_label="Order received", source="model_inferred", from_score=None, from_band=None, to_score=assessment.score, to_band=assessment.band, method=assessment.method, ml_score=assessment.ml_score, rules_score=assessment.rules_score, reasons_added=assessment.reasons, reasons_removed=[])]` before the save.

## 6. Call sites (one line each: `risk.rescore(repo, order_id, TRIGGER, LABEL, SOURCE)`)
Put each call **after** that code path's last `repo.save_order(...)` and after its timeline event, so no stale `order` object is saved over the new risk afterwards. If a function saves the order after your call, move your call below that save.

| Where | Trigger | Label | Source |
|---|---|---|---|
| `_tool_confirm_intent`, confirmed branch | `INTENT_CONFIRMED` | `Intent confirmed` | `customer_reported` |
| `_tool_confirm_intent`, declined branch | `INTENT_DECLINED` | `Intent declined` | `customer_reported` |
| `_tool_update_address` (the success path that emits `ADDRESS_UPDATED`) | `ADDRESS_UPDATED` | `Address corrected` | `customer_reported` |
| `_tool_record_ndr_statement` | `NDR_STATEMENT_RECORDED` | `Customer statement recorded` | `customer_reported` |
| `payments.py`, right after the `PAYMENT_CONFIRMED` event and **before** `fresh_order = repo.get_order(...)` | `PAYMENT_CONFIRMED` | `Payment confirmed` | `system_observed` |
| `payments.py`, `status == "FAILED"` branch, after the order and link are saved | `PAYMENT_FAILED` | `Payment failed` | `system_observed` |
| `courier.py`, NDR branch, after the `NDR_RECEIVED` event | `NDR_RECEIVED` | `Delivery attempt failed` | `courier_reported` |

Do not add a call to `record_delivery_availability` (its `ADDRESS_UPDATED` event is a slot note, not an address change) or to merchant actions.
Import `risk` lazily inside functions if a circular import appears; report it under Assumptions.

## 7. Frontend
**`RiskHistory.tsx` (new)**: props `{ history: RiskChange[] }`. Renders an `<ol>` newest first. Each entry shows: time (use existing `lib/format` helpers), `trigger_label`, a line `from_band from% → to_band to%` (omit the from part for `ORDER_RECEIVED`), the method (`Rules only` or `BigQuery ML + rules`), and two small lists: "Added" (reason label with signed pp, as in RiskCard) and "Removed". Use existing `RiskBadge` for bands. Tailwind only, same card styling, accessible (list semantics, no colour-only meaning: write the sign and the word "lowers"/"raises").

**`RiskCard.tsx`**: add optional prop `history?: RiskChange[]` (default `[]`).
- If `history.length > 1`, under the big score show a muted line `Was {first.to_score%} {first.to_band}` and a small delta chip `−41 pp` / `+12 pp` (current minus first), teal when negative, amber when positive. Include the sign as text.
- If `history.length > 1`, add a button `Risk history ({history.length})` with `aria-expanded` and `aria-controls`, **collapsed by default**; expanding renders `<RiskHistory history={history} />`.
- Footer text stays; append " Score updates as verified signals arrive; routing does not change automatically." Keep it one short sentence.

**`OrderDetail.tsx`**: pass `history={order.risk_history}` to `RiskCard`. Existing polling (2s) already refreshes the order, so no extra fetch.

**`Timeline.tsx`**: only if it maps event types to icons/labels, add `RISK_RESCORED` with a neutral icon and the label "Risk re-scored". Otherwise change nothing.

Orders seeded before this change have `risk_history` missing/empty: the UI must render them exactly as today (no button, no chip). The type is non-optional in TS, so make sure the API always returns `[]` (Pydantic default does this).

## 8. Tests (`backend/tests/test_risk_rescore.py`, new; use `MemoryRepo` fixtures as in `conftest.py`, USE_BQML off so scoring is rules-only)
1. Intake history: ingest an order via the existing helper/webhook; assert `risk_history` has exactly one `ORDER_RECEIVED` entry with `from_score is None` equal to `order.risk`.
2. `rescore` with no change returns the old assessment, adds no history, writes no `RISK_RESCORED` event.
3. Priya-like order: call tool `update_address` (complete address, readback true) then `confirm_intent`; assert each step appends a history entry, scores are non-increasing, `ADDRESS_MISSING_FLAT` is in the first change's `reasons_removed`, `INTENT_CONFIRMED` is in the second's `reasons_added`, and `order.state` is unchanged by `rescore` itself (compare before/after around a direct `risk.rescore` call).
4. Payment: complete the payment link via the existing webhook helper; assert a `PAYMENT_CONFIRMED` history entry, new band is LOW, a `RISK_RESCORED` timeline event exists, and `order.state == "READY_TO_SHIP"` (existing behaviour preserved).
5. Payment failed: send a FAILED callback; assert `PAYMENT_FAILED` in reasons_added and score up.
6. NDR: ship, out-for-delivery, NDR twice (existing sim helper): assert `NDR_ATTEMPTS` then `NDR_NO_RESPONSE` appear, score non-decreasing; then record a statement and assert `NDR_NO_RESPONSE` is in reasons_removed.
7. Declined intent: `confirm_intent` with declined; assert `INTENT_DECLINED` added and the state is whatever the tool already sets (do not assert any new state).
8. Failure isolation: monkeypatch `risk.compute_rules` (or the shared helper) to raise inside `rescore`; assert `rescore` returns None and the tool call still returns `ok=True`.
Extend `test_e2e_flows.py` with one assertion on the Priya story: final `risk.band` is LOW or MEDIUM and `risk_history` length >= 3.

## Verify (paste real output)
```bash
cd backend && ruff check . && pytest -q && cd ..
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build && cd ..
git diff --stat origin/main
git grep -n "AIza\|AQ\." -- . ':!prompts' ':!docs' || echo "no secrets"
```
Existing tests must all still pass without edits (except the one e2e addition).

## Do not
- Do not change routing, state transitions, policy thresholds or any tool's return payload.
- Do not call `risk.rescore` from a router; only from the sites in section 6.
- Do not re-score on a timer or on page load.
- Do not add Pub/Sub, queues or threads. The 2 s BigQuery timeout inside a tool call is accepted; list the measured extra latency if you can observe it.
- Do not claim the ML model was retrained or improved; the card keeps saying "BigQuery ML + rules".

## Final report
Use the format in `00_AGENT_RULES.md`. Under Assumptions state: where `rescore` was placed in each function, any circular-import workaround, and whether `update_address` already refreshes `address.missing_fields` and `completeness_score` (if it does not, say so; do not fix it outside the allowed paths).
