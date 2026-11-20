# W2-RISK (A2) — Risk scoring + routing policy (branch `feat/risk-policy`, strongest model, ~2 h)
Start after `feat/ingest` is merged to main. Replaces the `TODO(A2)` stubs in `risk.py` and `policy.py`. `pipeline.py` already calls `risk.score(order, policy)` and `policy.route(repo, order, policy)` — do NOT edit it.

## Read first
`prompts/00_AGENT_RULES.md`, `docs/02_CONTRACTS.md` §2 (RiskAssessment, RiskReason, MerchantPolicy), §3 (state machine), §4 (event types), `backend/app/models.py`, `backend/app/services/{risk,policy,timeline,pipeline,demo_templates,address}.py`, `backend/app/repo/base.py`.

## Allowed paths
`backend/app/services/risk.py`, `backend/app/services/policy.py`, `backend/tests/test_risk.py`, `backend/tests/test_policy.py`. Nothing else. If you need `config.py`/`models.py` changes, list them under "Needs from others".
Allowed event types for this branch (use these strings exactly, from contract §4): `ROUTED`, `COD_APPROVED`, `READY_TO_SHIP`, `ESCALATED`, `CANCELLED` is NOT an event (state only). Do not invent event types.

## 1. `risk.py`
```python
def band_for(score: float, thresholds: dict) -> RiskBand
def compute_rules(order: Order) -> tuple[float, list[RiskReason]]
def ml_score(order: Order) -> float | None
def score(order: Order, policy: MerchantPolicy) -> RiskAssessment
```
`band_for`: score < thresholds["medium"] → LOW; < thresholds["high"] → MEDIUM; < thresholds["very_high"] → HIGH; else VERY_HIGH.

`compute_rules` — deterministic, explainable. Start from a baseline by payment mode, add the weights below, clamp to [0.0, 1.0], round to 2 decimals. Baseline: COD 0.25, PARTIAL_COD 0.12, PREPAID 0.02 (baseline is not a reason).
| Condition | code | label | weight |
|---|---|---|---|
| `customer.prior_orders == 0` | `FIRST_ORDER` | First order from this customer | +0.15 |
| `customer.prior_rto >= 1` | `PRIOR_RTO` | Previous returned orders | +0.20 per RTO, max +0.40 |
| `"flat_house" in address.missing_fields` | `ADDRESS_MISSING_FLAT` | Flat / house number missing | +0.20 |
| `"landmark" in address.missing_fields` | `ADDRESS_MISSING_LANDMARK` | Landmark missing | +0.05 |
| `"PINCODE_CITY_MISMATCH" in address.issues` | `PINCODE_CITY_MISMATCH` | Pincode and city don't match | +0.15 |
| `"PINCODE_INVALID" in address.issues` | `PINCODE_INVALID` | Pincode looks invalid | +0.10 |
| pincode tier 2 / tier 1 (from `address.load_pincodes()`; skip if absent) | `HIGH_RTO_AREA` | High-return area | +0.10 / +0.05 |
| `order_value_inr > 2500` | `HIGH_VALUE` | High order value | +0.07 |
| order hour IST ≤ 5 (parse `order.created_at`; skip on parse failure) | `LATE_NIGHT` | Late-night order | +0.05 |
| `prior_orders >= 3 and prior_rto == 0` | `LOYAL_CUSTOMER` | Repeat customer, no returns | −0.15 |
Reasons list = all rows that fired, sorted by `abs(weight)` descending, max 5. `RiskReason.weight` is the signed number above. For PREPAID orders only `PRIOR_RTO` and `LOYAL_CUSTOMER` can fire; skip all address, value, area and time rows.

`ml_score(order)`: return `None` unless `settings.use_bqml` and `settings.gcp_project` are set. Otherwise one parameterised BigQuery query with a **3 second** timeout:
```sql
SELECT predicted_label_probs FROM ML.PREDICT(MODEL `{project}.{dataset}.cod_risk_model`, (SELECT @payment_mode AS payment_mode, ...13 features...))
```
Feature mapping (names must match `ml/features.py` FEATURES): payment_mode, order_value_inr, is_first_order (prior_orders==0 → 1), prior_orders, prior_rto_count (=customer.prior_rto), address_completeness (`address.completeness_score`), missing_flat, missing_landmark (0/1 from missing_fields), pincode_city_mismatch (0/1 from issues), pincode_rto_tier (0 if unknown), order_hour_ist, num_items (`sum(i.quantity ...)` — read `LineItem` in models.py for the real field name), city_tier (1 if unknown). The probability is the entry in `predicted_label_probs` whose `label == 1`. Any exception, timeout or missing label → log a warning (class name only) and return `None`. Never raise.

`score`:
- `rules, reasons = compute_rules(order)`; `ml = ml_score(order)`.
- final = `round(0.7*ml + 0.3*rules, 2)` if `ml is not None`, else `rules`.
- `method`: `"bqml+rules"` or `"rules"`. `model_version`: `"cod_risk_model"` if ml used else `None`.
- `band = band_for(final, policy.thresholds)`; `scored_at = timeline.now_iso()`; `ml_score=ml`, `rules_score=rules`.

## 2. `policy.py`
Keep the three existing signatures. Add `band_for` re-export is NOT needed. Every state change saves via `repo.save_order` and logs via `timeline.append_event` (read its real signature in timeline.py).

`route(repo, order, policy)` — requires `order.risk`; band from `order.risk.band`:
| band | new state | extra |
|---|---|---|
| LOW | `READY_TO_SHIP` | if `payment.mode == "COD"`: set `payment.status = "COD_APPROVED"` and append event `COD_APPROVED` (source `system_observed`, actor `policy-engine`) |
| MEDIUM | `AWAITING_CONFIRMATION` | set `next_action = "Waiting for WhatsApp confirmation"`; call `whatsapp.send_opener(repo, order)` in try/except `Exception` (it is a stub today — a failure must not break routing) |
| HIGH | `AWAITING_CALL` | `next_action = "Call customer"` |
| VERY_HIGH | `HELD_FOR_REVIEW` | `next_action = "Merchant review needed"` (never auto-cancel) |
Always append event `ROUTED` (title `Routed to <state>`, channel `SYSTEM`, source `system_observed`, actor `policy-engine`, detail `{"band":..., "state":...}`) and, for LOW, also `READY_TO_SHIP`. Return the saved order. Idempotent: if `order.state` is not `SCORED`, return the order unchanged.

`apply_ready_rule(repo, order, policy)` — implement exactly the READY rule in contract §3: `intent_status == "CONFIRMED"` AND `address_status in {"VERIFIED","CORRECTED"}` AND (`payment.status == "PAID"` OR (`payment.mode == "COD"` AND `order.risk.band in policy.allow_cod_bands`)) AND state in {`AWAITING_CONFIRMATION`,`AWAITING_CALL`,`HELD_FOR_REVIEW`}. If satisfied: for COD set `payment.status = "COD_APPROVED"` + event `COD_APPROVED`; set state `READY_TO_SHIP` + event `READY_TO_SHIP`. If `intent_status == "DECLINED"`: state `CANCELLED` (no event type invented; the declining tool already logged `INTENT_DECLINED`). Otherwise return unchanged.

`escalate(repo, order, policy)` — `AWAITING_CONFIRMATION → AWAITING_CALL`, `AWAITING_CALL → HELD_FOR_REVIEW`; any other state: return unchanged. Append `ESCALATED` (detail `{"from":..., "to":...}`). Do NOT change `risk.band`.

## 3. Tests (`test_risk.py`, `test_policy.py`; memory repo; no network)
- Build orders with `build_order` or direct `Order(...)` fixtures. Assert exact outputs:
  - **Priya-like** (COD, first order, address missing flat and landmark, pincode tier 1 present via monkeypatched `load_pincodes`) → rules score ≥ 0.60 and band HIGH with `policy.thresholds` default; top reason `ADDRESS_MISSING_FLAT` or `FIRST_ORDER`.
  - **Rahul-like** (COD, first order, complete address, tier 1) → 0.45, band MEDIUM.
  - **Loyal prepaid** (PREPAID, prior_orders 8, prior_rto 0) → 0.0 (clamped), band LOW.
  - `band_for` boundaries: 0.34→LOW, 0.35→MEDIUM, 0.60→HIGH, 0.85→VERY_HIGH.
  - `ml_score` returns `None` with `use_bqml=false` and when the BigQuery client raises (monkeypatch).
  - `route` for each band: resulting state, events present, LOW+COD becomes `COD_APPROVED`; routing twice does not duplicate events.
  - `apply_ready_rule`: confirmed+verified+COD+allowed band → READY_TO_SHIP; declined → CANCELLED; HELD_FOR_REVIEW with unconfirmed intent stays.
  - `escalate`: both transitions, and no-op in other states.
- End-to-end: `POST /api/demo/new-order` with the Priya template (see `demo_templates.py`) now yields an order in state `AWAITING_CALL` and a timeline containing `RISK_SCORED` and `ROUTED` (address analysis may still be a stub: if `address.analyze` raises `NotImplementedError` the order has no missing fields — in that case this test is marked `pytest.skip("needs feat/address-intel")`).

## Verify (paste real output)
```bash
ruff check backend && (cd backend && pytest -q)
```
Report: per-scenario scores and bands, assumptions, and any contract mismatch. Commits: `feat: risk scoring`, `feat: routing policy`.
