# W4-E2E — End-to-end flow tests for the two demo stories (branch `test/e2e-flows`, fast model, medium effort, ~1 h)
Backend tests only. No application code changes. These tests lock in the demo flows so later edits cannot silently break them, and they show reviewers the product is tested end to end.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §5, §7b, `docs/02_CONTRACTS.md` §3, §6, §7, `backend/tests/` (copy fixtures and the way existing tests create a `TestClient`, sign webhooks and force the memory repo), `backend/app/routers/{demo,orders,tools,pay,webhooks,metrics}.py`.

## Allowed paths
New files only: `backend/tests/test_e2e_flows.py`. If a shared fixture is truly needed, put it inside that file. Do NOT edit any application file or existing test. If a test reveals a real bug, do not fix it: mark that single test `@pytest.mark.xfail(strict=True, reason="BUG: …")` and list it under "Needs from others" with a one-line description.

## Rules for every test
Memory repo (`REPO_BACKEND=memory`), `TestClient`, no network, no Gemini key (monkeypatch `get_settings` or the env exactly as existing tests do so `gemini_text` returns `None` and the rule-based fallbacks run), start each test with `POST /api/demo/reset`. Drive everything through public HTTP routes (`/api/tools/{tool}`, `/api/orders/...`, `/api/sim/courier`, `/api/pay/{link_id}/complete`, `/api/messages` routes as they exist), reading the timeline from `GET /api/orders/{id}`.

## Tests
1. **Priya prevent story (RS-1042, seeded HIGH COD, state AWAITING_CALL):** `confirm_intent(confirmed=true)`; `update_address` with `flat_house="12"`, `building="Ganesh Residency"`, `city="Pune"`, `pincode="411038"`, `customer_confirmed_readback=true`; `send_prepaid_offer("PREPAID100")`. Assert in order: events `INTENT_CONFIRMED`, `ADDRESS_UPDATED`, `PAYMENT_LINK_CREATED` exist; `payment.status == "LINK_SENT"` and NOT `PAID` after the offer; after `POST /api/pay/{link_id}/complete {"outcome":"SUCCESS"}` the payment is `PAID` and a `PAYMENT_CONFIRMED` event exists; `payment.mode`/`offer_id` reflect the offer; the timeline `source` of the address and intent events is `customer_reported`.
2. **Payment only via callback:** calling `update_address`/`keep_cod`/`confirm_intent` never sets `PAID`; `FAILED` outcome leaves status non-paid and writes the failed callback event.
3. **Guardrails fire:** `send_prepaid_offer("PREPAID500")` → `policy_blocked True` and a `POLICY_BLOCKED` event; `update_address` with `customer_confirmed_readback=false` → blocked with reason `READBACK_REQUIRED`; `update_address` with city `Mumbai` and pincode `411038` → blocked `PINCODE_CITY_MISMATCH`; `keep_cod` on a `VERY_HIGH` band order (create one by saving a modified copy through the repo or a demo template, whichever existing tests do) → blocked.
4. **Rahul recover story (RS-1077, seeded OUT_FOR_DELIVERY):** `POST /api/sim/courier {status:"NDR", ndr_reason:"CUSTOMER_UNAVAILABLE"}` → state `NDR`, `ndr_case.status == "OPEN"`, `attempt_count == 1`, event `NDR_RECEIVED` with `simulated` true and source `courier_reported`; `record_ndr_statement(courier_visited="no", courier_called="no", next_slot="kal 6 baje")` → event `NDR_STATEMENT_RECORDED`, source `customer_reported`; `request_reattempt(slot="kal shaam 6 baje")` → events `DISPUTE_FILED` (label contains "customer-reported") then `REATTEMPT_REQUESTED`; case status `REATTEMPT_REQUESTED`; `reattempt_requested_for` set.
5. **Early RTO story:** an order that goes `OUT_FOR_DELIVERY → NDR → OUT_FOR_DELIVERY → NDR` with NO customer statement ends in `RTO_INITIATED` with events `EARLY_RTO_REQUESTED` then `RTO_INITIATED`; with a customer statement recorded after the first NDR it stays in `NDR`.
6. **Happy path to delivery:** create `LOW` order via `POST /api/demo/new-order` (`RANDOM` until a LOW one appears, or use a seeded LOW order), `DISPATCH` action → `SHIPPED`; courier `OUT_FOR_DELIVERY` then `DELIVERED`; invalid jump (`DELIVERED` straight from `SHIPPED`) → HTTP 409 and no new event.
7. **Idempotent and signed webhooks:** the same signed order webhook `event_id` twice → second response `duplicate: true` and still one order; a bad signature → 401; a payment webhook with a wrong secret → 401.
8. **Metrics agree with data:** after the flows above (run them in one test), `GET /api/metrics/overview` values equal counts recomputed from `GET /api/orders?limit=1000` (cod_orders, awaiting, ready, ndr_open, prepaid_conversions).
9. **Voice session contract (no Gemini):** monkeypatch `app.services.voice._mint_token` to return `"tok_test"`; `POST /api/voice/session` for RS-1042 returns 200 with `token == "tok_test"`; run the tool route with the returned `interaction_id`, then `POST /api/voice/{id}/transcript` with two items and `POST /api/voice/{id}/end`; assert `outcome` matches the events written (e.g. `CONFIRMED_PREPAID` after an offer) and exactly one `CALL_ENDED` event exists even if `end` is called twice. If the flow-fix branch (`fix/voice-flow`) is not merged yet, expect the `end_call` guard NOT to exist; do not assert on `end_call` behaviour in this test.

## Verify (paste real output)
```bash
ruff check backend && (cd backend && pytest -q backend/tests/test_e2e_flows.py -q 2>&1 | tail -15) && (cd backend && pytest -q)
```
Commit: `test: end-to-end flow tests for prevent and recover stories`.
