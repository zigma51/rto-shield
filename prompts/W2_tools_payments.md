# W2-TOOLS (A3) — Typed tool executor + payment link + payment callback (branch `feat/tools-payments`, strongest model, high effort, ~2.5 h)
Start after BOTH `feat/risk-policy` and `feat/address-intel` are merged to main. This is the guardrail core: everything customer-facing goes through `tools/executor.py`. Replaces all `TODO(A3)`.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §5 rules 1–4, `docs/02_CONTRACTS.md` §3, §4, §6, §7 (tool declarations + policy checks), `backend/app/models.py` (`ToolResult`, `ToolCallRequest`, `PaymentEvent`, `PayCompleteRequest`, `Payment`, `Offer`, `NdrCase`, `Interaction`), `backend/app/tools/executor.py`, `services/{payments,policy,timeline,address}.py`, `routers/{tools,pay,webhooks,demo}.py`, `repo/base.py`.

## Allowed paths
`backend/app/tools/executor.py`, `backend/app/services/payments.py`, `backend/app/routers/tools.py`, `backend/app/routers/pay.py`, `backend/app/routers/webhooks.py` (ONLY the body of `webhook_payment` after the idempotency check), `backend/tests/test_executor.py`, `backend/tests/test_payments.py`.
Allowed event types (contract §4, exact strings): `INTENT_CONFIRMED`, `INTENT_DECLINED`, `ADDRESS_UPDATED`, `OFFER_SENT`, `PAYMENT_LINK_CREATED`, `COD_PREFERRED`, `PAYMENT_CALLBACK`, `PAYMENT_CONFIRMED`, `POLICY_BLOCKED`, `HANDOFF_REQUESTED`, `NDR_STATEMENT_RECORDED`, `DISPUTE_FILED`, `REATTEMPT_REQUESTED`. (`COD_APPROVED`/`READY_TO_SHIP`/`CANCELLED` come only from `policy.apply_ready_rule`.)

## 1. `executor.execute(repo, order_id, interaction_id, tool_name, args, channel) -> ToolResult`
Never raises. Always returns `ToolResult`. Flow:
1. Unknown `tool_name` → `ok=False, policy_blocked=False, message_for_agent="Unknown action."` (no event).
2. Order missing → `ok=False`, message "Order not found." (no event).
3. Order state in {`CANCELLED`,`DELIVERED`,`RTO_INITIATED`} → blocked (step 5 below) with reason `ORDER_CLOSED`, message "This order is closed. Offer to connect the merchant."
4. Load `policy = repo.get_policy(order.merchant_id) or DEFAULT_POLICY` (from `app.services.demo_templates`). Dispatch to handler `_tool_<name>(repo, order, policy, args, channel, interaction_id)` which returns `ToolResult`.
5. **Block helper** `_block(repo, order, tool, reason_code, message, channel) -> ToolResult`: appends event `POLICY_BLOCKED` (title `Blocked: <tool>`, channel=channel, source `system_observed`, actor `policy-engine`, detail `{"tool","reason":reason_code}`) and returns `ToolResult(ok=False, policy_blocked=True, block_reason=reason_code, message_for_agent=message, order_state=order.state)`.
6. After every **successful** tool that can affect readiness (`confirm_intent`, `update_address`, `keep_cod`, and payment success in §3) call `policy.apply_ready_rule(repo, order, policy)` with a freshly loaded order, then set `ToolResult.order_state` to the final state.
Event `source`/`actor` for customer-supplied facts: `source="customer_reported"`, `actor="customer"`; for system actions: `source="system_observed"`, `actor="policy-engine"`. `channel` = the `channel` argument.

## 2. The nine tools (args exactly as contract §7; extra/missing args → `ToolResult(ok=False, message_for_agent="Missing or invalid information.")`, no event)
| Tool | Checks (block code → message) | Effects |
|---|---|---|
| `confirm_intent{confirmed, reason?}` | none | `confirmed` true → `intent_status="CONFIRMED"`, event `INTENT_CONFIRMED`; false → `"DECLINED"`, event `INTENT_DECLINED` (detail `{"reason"}`), then `apply_ready_rule` (which cancels). message_for_agent: "Recorded. Thank you." |
| `update_address{...fields, customer_confirmed_readback}` | readback required: if `policy.require_address_readback` and not `customer_confirmed_readback` → `READBACK_REQUIRED`: "Read the full address back and get a clear yes first." Pincode (provided or existing) must match `^\d{6}$` → `PINCODE_INVALID`: "That pincode is not valid; ask again." If `address.load_pincodes()` has the pincode and `normalize_city`(city) differs from the pincode's city → `PINCODE_CITY_MISMATCH`: "Pincode and city don't match; ask again." | Merge non-empty provided fields into the order address (`flat_house, building, street, landmark, locality, city, pincode`); rebuild `raw` as the non-empty parts joined by ", " (city + pincode last); recompute via `address.recompute(addr)`; set `address_status="CORRECTED"` if `missing_fields` has no `flat_house`/`pincode` else `"NEEDS_REVIEW"`; event `ADDRESS_UPDATED` (source customer_reported) detail `{changed_fields, missing_fields}`. message: "Address saved." |
| `send_prepaid_offer{offer_id}` | offer exists in `policy.offers` → else `OFFER_NOT_ALLOWED`; band ≥ `offer.min_band` using order `LOW<MEDIUM<HIGH<VERY_HIGH` → else `OFFER_NOT_ALLOWED`; `payment.mode != "PREPAID"` and `payment.status != "PAID"` → else `ALREADY_PREPAID`; order has `risk` → else `NOT_SCORED`. Message for all: "That offer isn't available for this order." (`ALREADY_PREPAID`: "This order is already paid.") | `payments.create_link(repo, order, offer)`; `payment.status="LINK_SENT"`, `link_id`, `link_url`, `offer_id`; events `OFFER_SENT` (detail offer_id, label) then `PAYMENT_LINK_CREATED` (detail link_id, url, amount_inr, channel `PAYMENT`). `data={"link_url","amount_inr"}`; message "Payment link sent. Payment is complete only when it is confirmed; do not say it is paid." NEVER set PAID here. |
| `keep_cod{}` | `order.risk.band in policy.allow_cod_bands` and `payment.mode != "PREPAID"` → else `COD_NOT_ALLOWED`: "This order needs prepaid payment or merchant review." | event `COD_PREFERRED` (source customer_reported); then ready rule. message "Noted: cash on delivery." |
| `record_delivery_availability{preferred_slot, instructions?}` | none | event `ADDRESS_UPDATED` titled `Delivery slot noted` (contract has no dedicated type), detail `{"preferred_slot","instructions"}`; source customer_reported. |
| `record_ndr_statement{courier_visited, courier_called, next_slot?, notes?}` | `order.ndr_case` exists else `NO_OPEN_NDR`: "There is no failed delivery to discuss." | set `ndr_case.customer_statement = {...args, "recorded_at": now}`, `ndr_case.status="CUSTOMER_CONTACTED"`; event `NDR_STATEMENT_RECORDED` source `customer_reported` title `Customer says: courier visited=<v>, called=<c>`. |
| `request_reattempt{slot}` | `ndr_case` exists and status not `CLOSED` else `NO_OPEN_NDR` | `ndr_case.reattempt_requested_for=slot`, status `REATTEMPT_REQUESTED`; event `REATTEMPT_REQUESTED`. If `customer_statement.courier_visited == "no"`: set `ndr_case.dispute_id = f"DSP-{order_id}"`, status `DISPUTE_FILED` and append event `DISPUTE_FILED` titled `Attempt disputed (customer-reported)` source customer_reported BEFORE the reattempt event. message "Reattempt requested." |
| `request_human_handoff{reason}` | none | event `HANDOFF_REQUESTED`; `order.next_action="Merchant follow-up needed"`; message "A team member will follow up." |
| `end_call{summary}` | none | no order mutation; return ok with message "Call ended." (the interaction summary is written by the voice router, not here). |
Save the order via `repo.save_order` after every mutation. Every event goes through `timeline.append_event`.

## 3. Payments
`services/payments.py::create_link(repo, order, offer) -> dict`: `link_id = "lnk_" + uuid4().hex[:10]`; `amount_inr = max(order.order_value_inr - offer.value_inr, 1)` for `type == "PREPAID_DISCOUNT"`, `offer.value_inr` for `"PARTIAL_COD"`; `url = f"{settings.public_base_url}/pay/{link_id}"`; persist `{link_id, order_id, offer_id, amount_inr, offer_type, url, status:"CREATED", created_at}` via `repo.save_payment_link`; return it.
`services/payments.py::apply_callback(repo, event: PaymentEvent) -> PaymentWebhookResponse` (idempotency is already done by the router; do not repeat it):
1. `link = repo.get_payment_link(event.link_id)`; missing → `PaymentWebhookResponse(ok=False)`.
2. Load order, policy. Append `PAYMENT_CALLBACK` (channel `PAYMENT`, source `system_observed`, actor `payment-provider-sim`, `simulated=True`, detail `{status, amount_inr, link_id}`).
3. `event.status == "FAILED"` → `payment.status="FAILED"`; link status `FAILED`; return `ok=True, payment_status="FAILED"`.
4. `SUCCESS` but `event.amount_inr != link["amount_inr"]` → do not mark paid; detail of a second `PAYMENT_CALLBACK` is not needed; return `ok=False, payment_status=order.payment.status`.
5. `SUCCESS` and amount matches → **the only place in the code base that sets `payment.status="PAID"`**: set `PAID`, `paid_at=now`, `amount_inr=link amount`, `mode="PREPAID"` for `PREPAID_DISCOUNT` or `"PARTIAL_COD"` for partial; link status `PAID`; event `PAYMENT_CONFIRMED` (source `system_observed`); then `policy.apply_ready_rule`; return `ok=True, payment_status="PAID"`.
`routers/webhooks.py::webhook_payment`: replace the 501 line with `return payments.apply_callback(repo, payload)`.
`routers/pay.py`:
- `GET /pay/{link_id}`: 404 if unknown link; else a tiny server-rendered HTML page (`lang="en"`, title "Test payment", shows merchant name, `₹{amount}`, order id, a "SIMULATED payment" notice, two buttons "Pay ₹X (simulated)" and "Fail payment" — real `<button>`s, visible focus, AA contrast) whose inline script POSTs `/api/pay/{link_id}/complete` with `{"outcome": ...}` and shows the result text in an `aria-live="polite"` region. Escape all dynamic values with `html.escape`.
- `POST /api/pay/{link_id}/complete`: build `PaymentEvent(event_id=f"pay_{uuid4().hex[:10]}", link_id, status=outcome, amount_inr=link amount, ts=now)`, sign the JSON body with `settings.payment_webhook_secret` and deliver it to the payment webhook handler **the same way `routers/demo.py` already delivers its signed order webhook** (read it and reuse that pattern; do not invent a new one). Return the `PaymentWebhookResponse`.
`routers/tools.py`: pass `channel="VOICE"` by default; if the request has an `interaction_id`, look up that interaction and use its `channel` (default VOICE if not found). Remove `_run_stub`.

## 4. Tests (memory repo, no network)
`test_executor.py` — exact assertions:
- `confirm_intent(true)` on AWAITING_CALL order with address VERIFIED + COD HIGH → state `READY_TO_SHIP`, payment `COD_APPROVED`; `confirm_intent(false)` → `CANCELLED`.
- `update_address` without readback → `policy_blocked`, event `POLICY_BLOCKED` exists, address unchanged; with readback and bad pincode "1234" → blocked `PINCODE_INVALID`; valid update → events `ADDRESS_UPDATED`, `missing_fields` shrinks, `address_status="CORRECTED"`.
- `send_prepaid_offer`: MEDIUM order + `PREPAID100` (min_band HIGH) → blocked; HIGH order + `PREPAID100` → link created, `payment.status=="LINK_SENT"`, **never "PAID"**; PREPAID order → blocked `ALREADY_PREPAID`.
- `keep_cod` on VERY_HIGH (not in allow_cod_bands) → blocked.
- NDR tools: no `ndr_case` → `NO_OPEN_NDR`; with case + `courier_visited="no"` → events in order `NDR_STATEMENT_RECORDED`, `DISPUTE_FILED`, `REATTEMPT_REQUESTED`.
- Closed order → blocked `ORDER_CLOSED`; unknown tool → `ok=False`.
- `POST /api/tools/confirm_intent` via `TestClient` returns a valid `ToolResult`.
`test_payments.py`: signed `SUCCESS` callback with correct amount → `PAID` + `PAYMENT_CONFIRMED` + ready rule; wrong amount → stays `LINK_SENT`; `FAILED` → `FAILED`; replaying the same `event_id` → idempotent (no second event); bad signature → 401; `GET /pay/{id}` returns 200 with both buttons, unknown id 404; `POST /api/pay/{id}/complete` end-to-end marks the order `PAID`.
Also grep proof: `grep -rn '"PAID"' backend/app` must show assignments ONLY in `payments.py` and `ingest.py` (prepaid checkout); paste the output.

## Verify (paste real output)
```bash
ruff check backend && (cd backend && pytest -q)
grep -rn 'status = "PAID"\|status="PAID"' backend/app
```
Commits: `feat: tool executor`, `feat: payment link and callback`.
