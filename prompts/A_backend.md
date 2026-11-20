# A — Backend prompts (P1). Run in order, one Antigravity conversation each.
Always start with: "Read AGENTS.md and docs/02_CONTRACTS.md first. Contracts are law."

---
## A1 — Ingest & order lifecycle core (H1–H5)
Implement order ingestion for real.
1. `POST /webhooks/orders`: verify signature → idempotency → build `Order` from `IncomingOrder`:
   - `order_id` = `RS-` + 4-digit incrementing number (store counter in repo; memory: int; Firestore: `counters/orders` transaction).
   - `customer.customer_id` = hash of phone; `prior_orders`/`prior_rto` looked up from a small `data/customer_history.json` (phone → counts) — create it with ~10 fictional entries; unknown phone → 0/0.
   - `payment` from payment_mode; amount = order_value_inr.
   - `address_status` = INCOMPLETE until analysed.
   - state RECEIVED, event `ORDER_RECEIVED` (source system_observed, actor "merchant", channel SYSTEM).
2. Pipeline function `services/pipeline.py::process_new_order(repo, order_id)` run via BackgroundTasks AND awaited directly when `DEMO_MODE` (so the response already contains the band). Steps: `address.analyze` (stub OK until B3 lands — call through an interface) → `risk.score` (stub OK until A2) → `policy.route` (stub OK until A2). Each step appends its timeline event.
3. `GET /api/orders`, `GET /api/orders/{id}` real (events oldest→newest, interactions).
4. `POST /api/demo/new-order {template}`: templates PRIYA_HERO, RAHUL_NDR_HERO, RANDOM (random fictional Indian names/cities from a list, random COD/prepaid 80/20, random address quality). Signs body with WEBHOOK_SECRET and calls the same handler function internally (not over HTTP).
5. `POST /api/demo/reset`: `repo.reset_all()`, re-create policy, load `data/seed_orders.json` (if exists) by writing orders + their events directly (seed events must look real and include actors), return count.
6. `POST /api/orders/{id}/actions`: APPROVE_COD (merchant override → COD_APPROVED, intent stays, `MERCHANT_OVERRIDE` event), HOLD, CANCEL, DISPATCH (only from READY_TO_SHIP → SHIPPED, sets fake AWB `AWB` + 10 digits, `SHIPPED` event, actor "courier-sim", simulated true), FAST_FORWARD_NO_REPLY (calls `policy.escalate`).
Tests: ingest happy path, duplicate, reset.

---
## A2 — Risk engine + policy routing (H6–H10)
1. `services/risk.py`
   - `compute_features(order) -> dict` with exactly these keys (BQML model uses the same names — coordinate with D3): `payment_mode, order_value_inr, is_first_order, prior_orders, prior_rto_count, address_completeness, missing_flat, missing_landmark, pincode_city_mismatch, pincode_rto_tier (0/1/2 from pincodes.json), order_hour_ist, num_items, city_tier`.
   - `rules_score(features) -> (float, list[RiskReason])`: transparent additive logistic-ish rules. Suggested weights: COD +0.20, first order +0.10, prior_rto_count≥1 +0.25, missing_flat +0.15, missing_landmark +0.08, pincode mismatch +0.20, pincode_rto_tier 2 +0.15 / 1 +0.07, order_value > 2500 +0.07, order_hour 0–5 +0.05, prepaid −0.40, prior_orders≥3 & prior_rto 0 −0.20. Clamp 0.02..0.98. Each nonzero rule → RiskReason with human label (English) and weight.
   - `ml_score(features) -> (float, list[RiskReason], model_version) | None`: if `USE_BQML`, run `SELECT ... FROM ML.EXPLAIN_PREDICT(MODEL `{project}.{dataset}.cod_risk_model`, (SELECT <features as literals>), STRUCT(3 AS top_k_features))` with query timeout 3s; probability of label 1; map top attributions (positive only) to labels via a dict. On any exception → None and log warning.
   - `score(order, policy) -> RiskAssessment`: blend per architecture 3.1; band via policy thresholds; method string; reasons = merged, deduped by code, top 5 by weight.
   - Event `RISK_SCORED` actor `bigquery-ml` if ML used else `rules-engine`, detail includes both scores.
2. `services/policy.py`
   - `route(order, policy)`: state per CONTRACTS section 3, `next_action` text, event `ROUTED` (actor policy-engine). If MEDIUM: call `whatsapp.send_opener(order)` (stub until B4) .
   - `is_ready(order, policy) -> bool` and `apply_ready_rule(repo, order, policy)` that transitions to READY_TO_SHIP + `COD_APPROVED` if needed, with events.
   - `escalate(order, policy)` (no reply) per contracts.
   - `allowed_offer(order, policy, offer_id) -> (bool, reason)`.
3. Unit tests: Priya hero gets HIGH with reasons incl. missing_flat; a returning prepaid customer gets LOW; threshold change in policy changes band.

---
## A3 — Tool executor, payments, test payment page (H10–H12) — use the strongest model
1. `tools/executor.py::execute(repo, order_id, interaction_id, tool_name, args, channel) -> ToolResult` implementing EVERY tool in CONTRACTS section 7 with the policy checks listed there. Rules:
   - Unknown tool → ok:false.
   - Each success → specific timeline event (INTENT_CONFIRMED / INTENT_DECLINED / ADDRESS_UPDATED / OFFER_SENT+PAYMENT_LINK_CREATED / COD_PREFERRED (keep_cod; COD_APPROVED is set only by the READY rule) / NDR_STATEMENT_RECORDED / DISPUTE_FILED / REATTEMPT_REQUESTED / HANDOFF_REQUESTED) with `source="customer_reported"` for things the customer said, `actor` = `gemini-3.8-live` if channel VOICE, `gemini-3.8-flash` if WHATSAPP_SIM, `merchant` if DASHBOARD.
   - Each refusal → `POLICY_BLOCKED` event (actor policy-engine) and `message_for_agent` telling the model exactly what to say/do next.
   - `update_address`: merge fields, recompute completeness via `address.recompute(address)`, status CORRECTED, keep old address in event detail (`before`/`after`).
   - `confirm_intent(false)`: state CANCELLED, never call again.
   - `end_call`: store summary on interaction.
   - After each success call `policy.apply_ready_rule`.
   - Return `order_state` in result.
2. `routers/tools.py` `POST /api/tools/{tool_name}` → executor with channel VOICE (if interaction channel is VOICE) .
3. `services/payments.py`: `create_link(order, offer)` → link_id `pl_` + 10 chars, amount = order_value − discount (or advance for PARTIAL), stores payment_links doc, url `${PUBLIC_BASE_URL}/pay/{link_id}`.
4. `GET /pay/{link_id}`: minimal mobile-styled HTML (inline CSS) titled "Test payment — Kesar & Co. (demo)", shows amount, offer, big "Pay ₹X (test UPI)" and small "Simulate failure" buttons; clearly says "TEST MODE — no real money". Buttons POST `/api/pay/{link_id}/complete`.
5. `/api/pay/{link_id}/complete`: builds payment webhook body, signs with PAYMENT_WEBHOOK_SECRET, calls the webhook handler function. `/webhooks/payment`: verify, idempotency, SUCCESS → payment.status PAID, mode PREPAID (or PARTIAL_COD), paid_at, events PAYMENT_CALLBACK (actor payment-sim, simulated true) + PAYMENT_CONFIRMED → apply_ready_rule. FAILED → status FAILED, event.
6. Tests: guardrail tests — (a) after send_prepaid_offer, state is not READY until callback; (b) update_address without readback is blocked; (c) PREPAID100 blocked for MEDIUM order; (d) keep_cod blocked when band not allowed.

---
## A4 — Courier simulator, NDR, early-RTO, metrics (H12–H16)
1. `/webhooks/courier` + `/api/sim/courier`: transitions per CONTRACTS section 3. NDR: create/append NdrCase attempt, attempt_count++, state NDR, event NDR_RECEIVED (source courier_reported, actor courier-sim, simulated true). DELIVERED / RTO_INITIATED events. OUT_FOR_DELIVERY after reattempt.
2. Early-RTO: on FAST_FORWARD_NO_REPLY for an NDR order, if early_rto_enabled and attempt_count ≥ early_rto_after_attempts and no customer_statement since last attempt → EARLY_RTO_REQUESTED → state RTO_INITIATED (detail explains rule that fired). Else → ESCALATED with reason.
3. `GET /api/metrics/overview` computed live from repo (see contract shape).
4. `GET /api/metrics/impact` returns `data/impact_metrics.json` (D5 creates it; until then return a placeholder with `label: "placeholder"`).
5. Extend `scripts/simulate.sh` with full Rahul scenario commands.
Tests: NDR → statement(no visit) → reattempt files dispute; 2 NDRs + fast-forward → RTO_INITIATED; early_rto disabled → ESCALATED.
