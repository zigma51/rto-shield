# Architecture Overview

This page summarizes the runtime state machine, COD risk scoring formula, and typed tool guardrails implemented in `backend/app/`.

## 1. Order state machine

Transitions are enforced by `backend/app/services/policy.py`, `backend/app/services/courier.py`, and `backend/app/routers/orders.py` (following `docs/02_CONTRACTS.md` section 3).

```mermaid
stateDiagram-v2
  [*] --> RECEIVED: POST /webhooks/orders
  RECEIVED --> SCORED: address + risk scored

  SCORED --> READY_TO_SHIP: LOW band
  SCORED --> AWAITING_CONFIRMATION: MEDIUM band
  SCORED --> AWAITING_CALL: HIGH band
  SCORED --> HELD_FOR_REVIEW: VERY_HIGH band

  AWAITING_CONFIRMATION --> AWAITING_CALL: escalate (no reply)
  AWAITING_CALL --> HELD_FOR_REVIEW: escalate (no reply)

  AWAITING_CONFIRMATION --> READY_TO_SHIP: READY rule or APPROVE_COD
  AWAITING_CALL --> READY_TO_SHIP: READY rule or APPROVE_COD
  HELD_FOR_REVIEW --> READY_TO_SHIP: READY rule or APPROVE_COD

  AWAITING_CONFIRMATION --> CANCELLED: intent DECLINED or CANCEL
  AWAITING_CALL --> CANCELLED: intent DECLINED or CANCEL
  HELD_FOR_REVIEW --> CANCELLED: intent DECLINED or CANCEL

  READY_TO_SHIP --> SHIPPED: DISPATCH or courier SHIPPED
  SHIPPED --> OUT_FOR_DELIVERY: courier OUT_FOR_DELIVERY
  OUT_FOR_DELIVERY --> DELIVERED: courier DELIVERED
  OUT_FOR_DELIVERY --> NDR: courier NDR
  OUT_FOR_DELIVERY --> RTO_INITIATED: courier RTO_INITIATED

  NDR --> OUT_FOR_DELIVERY: courier OUT_FOR_DELIVERY
  NDR --> RTO_INITIATED: courier RTO_INITIATED or early RTO

  CANCELLED --> [*]
  DELIVERED --> [*]
  RTO_INITIATED --> [*]
```

**READY rule (`services/policy.py::apply_ready_rule`)**
An order in `AWAITING_CONFIRMATION`, `AWAITING_CALL`, or `HELD_FOR_REVIEW` moves to `READY_TO_SHIP` when all three hold:
- `intent_status == "CONFIRMED"`
- `address_status in {"VERIFIED", "CORRECTED"}`
- `payment.status == "PAID"` OR (`payment.mode == "COD"` AND `risk.band in policy.allow_cod_bands`)

When satisfied with `COD` and not `PAID`, `payment.status` is set to `COD_APPROVED`. `payment.status` becomes `PAID` only inside `services/payments.py::apply_callback` after HMAC verification of `/webhooks/payment`.

**Early RTO rule (`services/courier.py::handle_courier_event`)**
On an incoming `NDR` event, if `policy.early_rto_enabled` is true, `order.attempt_count >= policy.early_rto_after_attempts` (default `2`), and `order.ndr_case.customer_statement is None`, the policy engine logs `EARLY_RTO_REQUESTED` and transitions the order to `RTO_INITIATED`.

## 2. Risk scoring blend and band thresholds

Implemented in `backend/app/services/risk.py`.

1. **Deterministic rules (`compute_rules`)**: starts from a payment baseline (`COD: 0.25`, `PARTIAL_COD: 0.12`, `PREPAID: 0.02`) and adds explainable weights, clamped to `[0.0, 1.0]`:
   - `PRIOR_RTO`: `+0.20` per prior RTO (capped at `+0.40`)
   - `LOYAL_CUSTOMER`: `-0.15` when `prior_orders >= 3` and `prior_rto == 0`
   - Non-prepaid signals: `FIRST_ORDER` (`+0.15`), `ADDRESS_MISSING_FLAT` (`+0.20`), `PINCODE_CITY_MISMATCH` (`+0.15`), `PINCODE_INVALID` (`+0.10`), `HIGH_RTO_AREA` (`+0.10` for `rto_tier == 2`, `+0.05` for `rto_tier == 1`), `HIGH_VALUE` (`+0.07` for `order_value_inr > 2500`), `ADDRESS_MISSING_LANDMARK` (`+0.05`), `LATE_NIGHT` (`+0.05` for IST hour `<= 5`).
   - Top 5 reasons sorted by `abs(weight)` descending are attached to `RiskAssessment.reasons`.
2. **BigQuery ML (`ml_score`)**: when `USE_BQML=true` and `GCP_PROJECT` is set, runs `ML.PREDICT` on `{GCP_PROJECT}.{BQ_DATASET}.cod_risk_model` with 13 features and a 3.0s timeout. Any timeout or error logs a warning and returns `None`.
3. **Blend (`score`)**:
   - ML available: `score = round(clamp(0.7 * ml + 0.3 * rules, 0.0, 1.0), 2)` (`method = "bqml+rules"`, `model_version = "cod_risk_model"`).
   - ML unavailable: `score = rules` (`method = "rules_only"`).
4. **Band thresholds (`band_for`, default `DEFAULT_POLICY.thresholds`)**:
   - `score < 0.35` -> `LOW`
   - `0.35 <= score < 0.60` -> `MEDIUM`
   - `0.60 <= score < 0.85` -> `HIGH`
   - `score >= 0.85` -> `VERY_HIGH`

## 3. Typed agent tools and policy checks

All customer-facing actions from Gemini Live voice calls and simulated WhatsApp chat execute only through `backend/app/tools/executor.py::execute`. Every tool validates strict Pydantic schemas (`extra="forbid"`). Before running any handler, `execute` blocks orders in closed states (`CANCELLED`, `DELIVERED`, `RTO_INITIATED`) with `POLICY_BLOCKED` (`ORDER_CLOSED`). Every policy refusal appends a `POLICY_BLOCKED` timeline event and returns `ok: false` with a plain-language `message_for_agent`.

| Tool | Purpose | Policy checks enforced in `tools/executor.py` |
|---|---|---|
| `confirm_intent` | Set `intent_status` to `CONFIRMED` or `DECLINED` | Strict boolean `confirmed`; triggers `apply_ready_rule` (moves to `CANCELLED` on decline, or `READY_TO_SHIP` if ready) |
| `update_address` | Save corrected address fields and recompute completeness | Blocks (`READBACK_REQUIRED`) if `policy.require_address_readback` and `customer_confirmed_readback` is false; blocks (`PINCODE_INVALID`) if pincode is not 6 digits; blocks (`PINCODE_CITY_MISMATCH`) if pincode city in `pincodes.json` conflicts with city; triggers `apply_ready_rule` |
| `send_prepaid_offer` | Create a simulated `/pay/:link_id` link and set `payment.status = LINK_SENT` | Blocks (`ALREADY_PREPAID`) if mode is `PREPAID` or status is `PAID`; blocks (`NOT_SCORED`) if order has no risk assessment; blocks (`OFFER_NOT_ALLOWED`) if `offer_id` is not in `policy.offers` or `order.risk.band < offer.min_band`. Never sets `PAID` |
| `keep_cod` | Record `COD_PREFERRED` event | Blocks (`COD_NOT_ALLOWED`) unless `risk.band in policy.allow_cod_bands` and `payment.mode != "PREPAID"`; triggers `apply_ready_rule` |
| `record_delivery_availability` | Log preferred delivery slot and instructions | Non-empty `preferred_slot`; logs `ADDRESS_UPDATED` (`customer_reported`) |
| `record_ndr_statement` | Store customer statement on open NDR case | Blocks (`NO_OPEN_NDR`) if `ndr_case` is missing or `CLOSED`; stores statement with `source = "customer_reported"` and sets case status to `CUSTOMER_CONTACTED` |
| `request_reattempt` | Book courier reattempt slot (and file dispute if no visit) | Blocks (`NO_OPEN_NDR`) if `ndr_case` is missing or `CLOSED`; if `customer_statement.courier_visited == "no"`, files `DISPUTE_FILED` (`customer_reported`, id `DSP-{order_id}`); sets case status to `REATTEMPT_REQUESTED` |
| `request_human_handoff` | Flag order for merchant follow-up | Non-empty `reason`; sets `order.next_action = "Merchant follow-up needed"` and logs `HANDOFF_REQUESTED` |
| `end_call` | Acknowledge call end with one-sentence summary | Non-empty `summary`; does not mutate order state (call end summary is saved via `/api/voice/{id}/end`) |
