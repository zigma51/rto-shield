# W1-INGEST (A1) — Order ingest, lifecycle core, Firestore repo (Suraj, branch `feat/ingest`, strongest model, ~2.5 h)

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md`, `docs/02_CONTRACTS.md` (all), then the current code in `backend/app/` (models.py, repo/, services/timeline.py, routers/).

## Allowed paths
`backend/app/repo/firestore_repo.py`, `backend/app/repo/memory_repo.py` (bug fixes only), `backend/app/services/pipeline.py`, `backend/app/services/ingest.py` (new), `backend/app/services/demo_templates.py` (new), `backend/app/routers/webhooks.py` (orders handler only), `backend/app/routers/orders.py`, `backend/app/routers/demo.py`, `backend/app/data/customer_history.json` (new), `backend/tests/**`.
Do NOT edit models.py, main.py, config.py, or any `# OWNER: B` file. Do not implement risk, policy, address or courier logic.

## 1. `services/ingest.py` (new)
```python
def build_order(repo: Repo, inc: IncomingOrder) -> Order
```
- `order_id = repo.next_order_id()`
- `customer_id = "cus_" + sha256(phone).hexdigest()[:10]`
- `prior_orders`, `prior_rto` from `data/customer_history.json` (`{"+919800000003": {"prior_orders": 5, "prior_rto": 0}, ...}`), default 0/0. Load the file once with `functools.lru_cache`.
- `payment = Payment(mode=inc.payment_mode, status="PAID" if inc.payment_mode == "PREPAID" else "PENDING", amount_inr=inc.order_value_inr)`.
  Add a comment: `# PREPAID orders arrive already paid by checkout; this is the only non-webhook PAID and it is system_observed.`
- `address = Address(raw=inc.address.raw, city=inc.address.city, pincode=inc.address.pincode)`
- `state="RECEIVED"`, `address_status="INCOMPLETE"`, `intent_status="UNKNOWN"`, `is_demo_hero=False`, `simulated=True`, `created_at=inc.created_at`, `updated_at=now_iso()`.

## 2. `services/pipeline.py`
```python
def process_new_order(repo: Repo, order_id: str) -> Order
```
Steps, each guarded so a missing implementation never breaks ingest:
1. Load order and policy (`repo.get_policy(order.merchant_id)`, fall back to `DEFAULT_POLICY` from `routers/demo.py` — move `DEFAULT_POLICY` into `services/demo_templates.py` and import it in `routers/demo.py`; keep the name).
2. Address: `try: order.address = address.analyze(raw, city, pincode)` → set `address_status = "VERIFIED" if not address.missing_fields and not address.issues else "NEEDS_REVIEW"` → save → event `ADDRESS_ANALYZED` (channel SYSTEM, source model_inferred, actor `get_settings().gemini_text_model`, detail `{missing_fields, issues, completeness_score}`). `except NotImplementedError: pass` (leave INCOMPLETE, log info "address analysis not available yet").
3. Risk: `try: order.risk = risk.score(order, policy)` → `state="SCORED"` → save → event `RISK_SCORED` (source model_inferred, actor `"bigquery-ml" if order.risk.method.startswith("bqml") else "rules-engine"`, detail `{score, band, ml_score, rules_score, method}`). `except NotImplementedError: return order`.
4. Route: `try: order = policy.route(repo, order, policy)` `except NotImplementedError: pass`.
5. Return the latest order from the repo.
Import service modules as modules (`from app.services import address, risk, policy as policy_svc`) so later branches can fill them without touching pipeline.

## 3. `POST /webhooks/orders` (replace the 501 path)
After signature + idempotency (keep P0 logic):
- `order = build_order(repo, inc)`; `repo.save_order(order)`
- event `ORDER_RECEIVED`: title `"Order received from merchant"`, channel SYSTEM, source system_observed, actor `"merchant"`, detail `{merchant_order_id, payment_mode, order_value_inr}`.
- If `settings.demo_mode`: `order = process_new_order(repo, order.order_id)` synchronously. Else: `background_tasks.add_task(process_new_order, repo, order.order_id)`.
- Return `OrderWebhookResponse(order_id, state, risk_band=order.risk.band if order.risk else None, duplicate=False)`.
- Duplicate path: if an order with this event's `merchant_order_id` exists, return its id/state; add event `DUPLICATE_IGNORED` to it (source system_observed, actor "merchant"). To find it add a dict in a small module-level helper using `repo.list_orders(limit=500)` — no new repo method.
Expose the handler body as `def ingest_order(repo, raw_body: bytes, signature: str | None, background_tasks) -> OrderWebhookResponse` so `demo.py` can call it without HTTP.

## 4. `services/demo_templates.py` (new)
- `DEFAULT_POLICY` (moved, unchanged).
- `def incoming_for(template: str, n: int) -> IncomingOrder` (`n` makes event_id/merchant_order_id unique):
  - `PRIYA_HERO`: Priya Deshmukh, `+919800000001`, hi, item `KUM-OIL-30` "Kumkumadi Face Oil 30ml" ×1 ₹1,499, COD, raw `"Near Ganesh temple, Kothrud, Pune 411038"`, city Pune, pincode 411038.
  - `RAHUL_NDR_HERO`: Rahul Verma, `+919800000002`, hi, item `ALOE-GEL-100` "Aloe Saffron Gel 100g" ×1 ₹899, COD, raw `"Flat 302, Shanti Apartments, 14 MG Road, near Regal Square, Indore 452001"`, city Indore, pincode 452001.
  - `RANDOM`: `random.Random(n)` picks from 12 fictional names, 8 cities with real pincodes (Pune 411001, Mumbai 400050, Nagpur 440010, Delhi 110024, Bengaluru 560034, Jaipur 302001, Lucknow 226010, Patna 800001), 6 SKUs (₹349–₹2,899), COD 80% / PREPAID 20%, address quality: 50% full ("Flat X, Building, Street, Locality, City PIN"), 30% missing flat ("Near <landmark>, Locality, City PIN"), 20% vague ("<Locality> <City>" with no pincode).
  - `created_at = now_iso()`, `event_id = f"evt_demo_{n}_{uuid4().hex[:6]}"`.

## 5. `routers/demo.py`
- `POST /api/demo/new-order`: `inc = incoming_for(template, n)`; body = `inc.model_dump_json().encode()`; `sig = sign(body, settings.webhook_secret)`; `resp = ingest_order(repo, body, sig, background_tasks)`; if template is a hero, load the order, set `is_demo_hero=True`, save. Return `{order_id}`.
- `POST /api/demo/reset`: `repo.reset_all()`; save `DEFAULT_POLICY`; if `backend/app/data/seed_orders.json` exists, load `{"orders": [...], "events": [...]}` (format defined in prompt W1_seed_data), validate each with `Order.model_validate` / `TimelineEvent.model_validate`, save all; return `{count: len(orders)}`. If the file is missing return `{count: 0}`.
  Note: `reset_all` resets the id counter; after seeding, set the counter above the highest seeded id. Add `def bump_counter(self, at_least: int) -> None` to BOTH repos (this is the one repo-interface addition allowed; add it to `base.py` too and note it in `docs/CONTRACT_CHANGES.md`). base.py edit is allowed for this single method.

## 6. `routers/orders.py` — `POST /api/orders/{order_id}/actions`
404 if missing. Each action writes a timeline event with channel DASHBOARD, source merchant_action, actor "merchant":
| action | allowed from states | effect | event type / title |
|---|---|---|---|
| APPROVE_COD | AWAITING_CONFIRMATION, AWAITING_CALL, HELD_FOR_REVIEW | `payment.status="COD_APPROVED"`, `intent_status="CONFIRMED"`, `state="READY_TO_SHIP"` | MERCHANT_OVERRIDE "Merchant approved COD" (detail note) |
| HOLD | any non-terminal | `state="HELD_FOR_REVIEW"` | HELD_FOR_REVIEW "Held by merchant" |
| CANCEL | any except SHIPPED, OUT_FOR_DELIVERY, NDR, DELIVERED, RTO_INITIATED | `state="CANCELLED"` | MERCHANT_OVERRIDE "Cancelled by merchant" |
| DISPATCH | READY_TO_SHIP | `state="SHIPPED"`, `courier_awb="AWB"+10 random digits` | SHIPPED "Handed to courier" (channel COURIER, source courier_reported, actor "courier-sim", simulated true) |
| FAST_FORWARD_NO_REPLY | any | `try: policy.escalate(...)` `except NotImplementedError:` 501 TODO(A2) | (escalate writes its own event) |
Disallowed state → HTTP 409 `{"detail": "Action <X> not allowed in state <Y>"}`.
Terminal states = CANCELLED, DELIVERED, RTO_INITIATED.

## 7. `repo/firestore_repo.py` — real implementation
Use `google.cloud.firestore.Client(project=settings.gcp_project or None)`. Collections exactly as contracts §5. Store models with `model_dump(mode="json")`.
- `next_order_id`: transaction on `counters/orders` doc field `value` (start 1000) → `RS-{value}`.
- `list_orders`: query `orders`, optional `where("state","==",state)`, order by `created_at` desc, limit; band filter in Python (`o.risk and o.risk.band == band`) after fetching `limit*3`.
- events: `orders/{id}/events`, order by `ts` asc. interactions: `orders/{id}/interactions` plus a top-level `interactions/{interaction_id}` doc `{order_id}` for `get_interaction` lookup.
- `check_and_mark_idempotent`: transaction — read `idempotency/{event_id}`; if exists return False; else create `{kind, received_at}` and return True.
- `reset_all`: delete documents in `orders` (and their subcollections), `interactions`, `idempotency`, `payment_links`, and `counters/orders`, in batches of 400. Policies kept.
- `bump_counter`: transaction sets value = max(value, at_least).
Do not write a Firestore test that needs the cloud; add `tests/test_firestore_repo_import.py` that only imports the module.

## 8. Tests (memory repo)
- `test_ingest.py`: signed Priya order → 200, `order_id` starts with `RS-`, timeline has `ORDER_RECEIVED`; same `event_id` again → `duplicate: true`; same payload with new event_id but same merchant_order_id → `duplicate: true` and `DUPLICATE_IGNORED` event exists.
- `test_demo.py`: `new-order PRIYA_HERO` → order exists with `is_demo_hero` true; `reset` returns count ≥ 0 and empties orders when no seed file.
- `test_actions.py`: create order, force state to READY_TO_SHIP via repo, DISPATCH → SHIPPED with AWB; DISPATCH again → 409.
- Update `test_webhooks.py` test (2) to expect 200.

## Verify (paste output)
```bash
ruff check backend && (cd backend && pytest -q)
cd backend && REPO_BACKEND=memory uvicorn app.main:app --port 8000 & sleep 3
scripts/simulate.sh order samples/order_priya.json
curl -s -XPOST localhost:8000/api/demo/new-order -H 'Content-Type: application/json' -d '{"template":"RANDOM"}'
curl -s localhost:8000/api/orders | python -m json.tool | head -40
pkill -f "uvicorn app.main:app"
```
If GCP is set up (`gcloud auth application-default login` done and `GCP_PROJECT` set), also run once with `REPO_BACKEND=firestore` and paste the output; otherwise say "Firestore not tested".

Commits: `feat: order ingest pipeline`, `feat: firestore repo`, `feat: merchant actions and demo endpoints`.
