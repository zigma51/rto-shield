# W2-NDR (A4) — Courier events, NDR cases, early-RTO, dashboard metrics (Suraj, branch `feat/ndr-courier`, strongest model, high effort, ~2.5 h)
Replaces every `TODO(A4)`: `services/courier.py`, the courier simulator in `routers/demo.py`, `routers/metrics.py`, plus `data/impact_metrics.json`. The state machine is contract §3 (NDR part). Start now (nothing else is required; `tools-payments` already merged).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §5, `docs/02_CONTRACTS.md` §2 (`NdrCase`, `CourierEvent`), §3, §4, §6, `backend/app/models.py`, `backend/app/services/{courier,timeline,demo_templates}.py`, `backend/app/routers/{webhooks,demo,metrics}.py`, `backend/app/repo/base.py`, `backend/app/data/seed_orders.json` (the three seeded NDR cases RS-1025..RS-1027 show the exact `ndr_case` shape).

## Allowed paths
`backend/app/services/courier.py`, `backend/app/routers/demo.py` (ONLY the `sim_courier` function and its imports), `backend/app/routers/webhooks.py` (ONLY the body of `webhook_courier` after the idempotency check), `backend/app/routers/metrics.py`, `backend/app/data/impact_metrics.json` (new), `backend/tests/test_courier.py`, `backend/tests/test_metrics.py`. Nothing else.
Event types you may append (exact strings): `SHIPPED`, `OUT_FOR_DELIVERY`, `NDR_RECEIVED`, `DELIVERED`, `EARLY_RTO_REQUESTED`, `RTO_INITIATED`.

## 1. `services/courier.py`
```python
class InvalidTransition(ValueError):
    """Raised when a courier event is not allowed in the order's current state."""

def handle_courier_event(repo: Repo, event: CourierEvent, simulated: bool) -> Order
```
- Missing order → `raise KeyError(event.order_id)`.
- Load `policy = repo.get_policy(order.merchant_id) or DEFAULT_POLICY` (from `app.services.demo_templates`).
- Allowed transitions (anything else → `InvalidTransition(f"{event.status} not allowed from {order.state}")`, no change, no event):
| event.status | allowed from | effect |
|---|---|---|
| `SHIPPED` | `READY_TO_SHIP` | state `SHIPPED`; `courier_awb = event.awb`; event `SHIPPED` |
| `OUT_FOR_DELIVERY` | `SHIPPED`, `NDR` | state `OUT_FOR_DELIVERY`; if coming from `NDR` and `ndr_case` exists and its status is `REATTEMPT_REQUESTED` keep the case open until the next NDR/DELIVERED; event `OUT_FOR_DELIVERY` |
| `NDR` | `OUT_FOR_DELIVERY` | see NDR handling below |
| `DELIVERED` | `OUT_FOR_DELIVERY` | state `DELIVERED`; if `ndr_case` set its status `CLOSED`; `next_action=None`; event `DELIVERED`. Never touch `payment.status` (payment is only changed by the payment callback). |
| `RTO_INITIATED` | `OUT_FOR_DELIVERY`, `NDR` | state `RTO_INITIATED`; if `ndr_case` set `CLOSED`; `next_action=None`; event `RTO_INITIATED` |
- Every event: channel `COURIER`, source `courier_reported`, actor `courier-partner`, `simulated=simulated`, detail `{"awb": event.awb, "courier_event_id": event.event_id}` (plus `{"ndr_reason": ...}` for NDR). Titles: `Shipped (AWB ...)`, `Out for delivery`, `Delivery failed: <reason in words>`, `Delivered`, `Returned to origin`.
- **NDR handling**: `order.attempt_count += 1`; `reason = event.ndr_reason or "CUSTOMER_UNAVAILABLE"`; if `order.ndr_case is None` create `NdrCase(case_id="NDR-" + <digits after the last '-' of order_id>, order_id=order.order_id, status="OPEN", attempts=[], customer_statement=None, dispute_id=None, reattempt_requested_for=None, early_rto_requested=False)`; append the attempt dict `{"attempt_no": order.attempt_count, "reason": reason, "courier_event_id": event.event_id, "ts": event.ts}`; if the case status was `REATTEMPT_REQUESTED`, `CUSTOMER_CONTACTED`, `DISPUTE_FILED` or `CLOSED`, set it back to `OPEN` and clear `reattempt_requested_for` (new failure); state `NDR`; `next_action = "Contact customer about the failed delivery"`; append event `NDR_RECEIVED`. Then apply the **early-RTO rule** (contract §3): if `policy.early_rto_enabled` and `order.attempt_count >= policy.early_rto_after_attempts` and `ndr_case.customer_statement is None`: set `ndr_case.early_rto_requested = True`, `ndr_case.status = "EARLY_RTO_REQUESTED"`, append event `EARLY_RTO_REQUESTED` (channel `SYSTEM`, source `system_observed`, actor `policy-engine`, title `Early return requested: no customer response after N attempts`, detail `{"attempts": N}`), then set state `RTO_INITIATED`, `next_action=None`, and append event `RTO_INITIATED` (channel `COURIER`, source `system_observed`, actor `policy-engine`, title `Return to origin started (early RTO)`). It must never be silent: both events are required.
- Save via `repo.save_order`; append events via `timeline.append_event` AFTER saving the mutated order and re-load the order from the repo before the next mutation (append_event re-saves `updated_at`). Return `repo.get_order(order_id)`.

## 2. Routers
`webhooks.py::webhook_courier`: replace the `_run_stub(...)` call with a direct call; `KeyError` → `HTTPException(404, "Order not found")`; `InvalidTransition` → `HTTPException(409, str(exc))`; keep the response `OkStateResponse(ok=True, state=order.state)`. Leave signature check, validation and idempotency untouched.
`demo.py::sim_courier(req: SimCourierRequest)`: load the order from the repo (missing → 404); build `CourierEvent(event_id="sim_" + uuid4().hex[:10], order_id=req.order_id, awb=order.courier_awb or ("AWB" + digits of order_id padded with zeros to 10 digits), status=req.status, ndr_reason=(req.ndr_reason or "CUSTOMER_UNAVAILABLE") if req.status == "NDR" else None, ts=timeline.now_iso())`; call `courier.handle_courier_event(repo, event, simulated=True)`; map `InvalidTransition` → 409; return `OkStateResponse(ok=True, state=order.state)`. (Direct in-process call is fine; do not add HTTP calls.)

## 3. Metrics (`routers/metrics.py`)
`GET /api/metrics/overview` → `MetricsOverview`, computed live from `repo.list_orders(...)` (read its signature; fetch all orders, limit 1000) and `repo.list_interactions(order_id)`:
- `cod_orders` = orders with `payment.mode in ("COD","PARTIAL_COD")` OR `payment.offer_id is not None`.
- `band_mix` = counts of `risk.band` over those COD-origin orders that have a `risk` (include all four keys, 0 when none).
- `awaiting` = state in `AWAITING_CONFIRMATION`, `AWAITING_CALL`, `HELD_FOR_REVIEW`. `ready` = state `READY_TO_SHIP`.
- `prepaid_conversions` = orders with `payment.offer_id is not None` and `payment.status == "PAID"`.
- `ndr_open` = orders with `ndr_case` whose status is not `CLOSED` and not `EARLY_RTO_REQUESTED`.
- `interventions` = `{"whatsapp": <number of interactions with channel WHATSAPP_SIM>, "voice": <number with channel VOICE>}` over all orders.
`GET /api/metrics/impact` → read `backend/app/data/impact_metrics.json` (cache with `functools.lru_cache`, path relative to the module) and return it; if the file is missing return `{"label": "Impact data unavailable", "items": []}`.

## 4. `backend/app/data/impact_metrics.json` (create exactly; every number carries a `label`; all values are SIMULATED assumptions and the file must say so)
```json
{
  "label": "Simulated impact model for the demo merchant. Assumptions, not measured results.",
  "currency": "INR",
  "items": [
    {"id": "baseline_rto_rate", "title": "Assumed COD return rate without RTO Shield", "value": 25, "unit": "%", "label": "Simulated assumption"},
    {"id": "shield_rto_rate", "title": "Modelled COD return rate with RTO Shield", "value": 17, "unit": "%", "label": "Simulated projection"},
    {"id": "avoided_per_1000", "title": "Returns avoided per 1,000 COD orders", "value": 80, "unit": "orders", "label": "Simulated: 1,000 x (25% - 17%)"},
    {"id": "cost_per_rto", "title": "Assumed cost of one returned order", "value": 150, "unit": "INR", "label": "Simulated assumption (forward + reverse shipping and handling)"},
    {"id": "saving_per_1000", "title": "Modelled saving per 1,000 COD orders", "value": 12000, "unit": "INR", "label": "Simulated: 80 x 150"},
    {"id": "prepaid_conversion", "title": "Modelled prepaid conversion on offers sent", "value": 22, "unit": "%", "label": "Simulated projection"},
    {"id": "address_fixed", "title": "Modelled share of incomplete addresses fixed before dispatch", "value": 61, "unit": "%", "label": "Simulated projection"}
  ]
}
```

## 5. Tests (memory repo, `TestClient`, no network; build orders directly or via `build_order`)
`test_courier.py`:
- `READY_TO_SHIP` order + `SHIPPED` → state `SHIPPED`, `courier_awb` set, event `SHIPPED` with `source=="courier_reported"`; `simulated=True` is stored on the event when requested.
- Full happy path `SHIPPED → OUT_FOR_DELIVERY → DELIVERED`; `payment.status` unchanged.
- `NDR` from `OUT_FOR_DELIVERY` → state `NDR`, `attempt_count==1`, `ndr_case` created with `case_id=="NDR-"+digits`, one attempt, status `OPEN`, event `NDR_RECEIVED`, and (default policy `early_rto_after_attempts=2`) NOT early-RTO yet.
- Second NDR after `OUT_FOR_DELIVERY` with no `customer_statement` → state `RTO_INITIATED`, events `EARLY_RTO_REQUESTED` then `RTO_INITIATED` in that order, `early_rto_requested True`. Same scenario but `customer_statement` set (monkeypatch the case before the second NDR) → state stays `NDR`, status `OPEN`, no RTO events.
- `early_rto_enabled=False` policy (save a policy copy to the repo) → never early RTO.
- Invalid transitions: `DELIVERED` from `RECEIVED` → 409 through `POST /api/sim/courier`; `SHIPPED` from `SCORED` → `InvalidTransition`.
- Webhook: signed `POST /webhooks/courier` (use `app.security.sign` with `settings.webhook_secret`) returns `{"ok": true, "state": ...}`; replay of the same `event_id` returns `state: null`; unknown order → 404; bad signature → 401.
- `POST /api/sim/courier` for each status on a freshly prepared order returns 200 with the new state; unknown order → 404.
`test_metrics.py`: after `POST /api/demo/reset`, `GET /api/metrics/overview` returns counts that equal values you recompute independently from `GET /api/orders` in the test (`cod_orders`, `awaiting`, `ready`, `ndr_open` with the seeded RS-1025..1027 giving `ndr_open >= 3`); `band_mix` has all four keys; `GET /api/metrics/impact` returns `label` and 7 items each with a `label` string.

## Verify (paste real output)
```bash
ruff check backend && (cd backend && pytest -q)
```
Then with `REPO_BACKEND=memory` run the backend and:
```bash
curl -s -X POST localhost:8000/api/demo/reset
curl -s localhost:8000/api/metrics/overview
curl -s -X POST localhost:8000/api/demo/new-order -H 'content-type: application/json' -d '{"template":"RAHUL_NDR_HERO"}'
bash scripts/simulate.sh courier <that order id> SHIPPED
```
(the last call may return a 409 JSON body if the order is not yet READY_TO_SHIP; paste it and explain). Commits: `feat: courier events and ndr cases`, `feat: early rto and metrics`.
