# 02 — CONTRACTS (frozen at H1; changes only via the human lead)

All JSON uses snake_case. Timestamps are ISO-8601 UTC strings. Money is integer rupees (`amount_inr: 1499`) to keep the demo simple.

---
## 1. Enums

```
PaymentMode      = "COD" | "PREPAID" | "PARTIAL_COD"
PaymentStatus    = "PENDING" | "LINK_SENT" | "PAID" | "COD_APPROVED" | "FAILED"
RiskBand         = "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH"
IntentStatus     = "UNKNOWN" | "CONFIRMED" | "DECLINED"
AddressStatus    = "INCOMPLETE" | "NEEDS_REVIEW" | "VERIFIED" | "CORRECTED"
OrderState       = "RECEIVED" | "SCORED" | "AWAITING_CONFIRMATION" | "AWAITING_CALL" | "HELD_FOR_REVIEW"
                 | "READY_TO_SHIP" | "CANCELLED" | "SHIPPED" | "OUT_FOR_DELIVERY" | "NDR"
                 | "DELIVERED" | "RTO_INITIATED"
Channel          = "SYSTEM" | "WHATSAPP_SIM" | "VOICE" | "DASHBOARD" | "COURIER" | "PAYMENT"
Source           = "system_observed" | "customer_reported" | "courier_reported" | "merchant_action" | "model_inferred"
Workflow         = "PRE_DISPATCH" | "NDR_RECOVERY"
NdrReason        = "CUSTOMER_UNAVAILABLE" | "ADDRESS_NOT_FOUND" | "CUSTOMER_REFUSED" | "PHONE_UNREACHABLE" | "COD_NOT_READY"
NdrCaseStatus    = "OPEN" | "CUSTOMER_CONTACTED" | "DISPUTE_FILED" | "REATTEMPT_REQUESTED" | "EARLY_RTO_REQUESTED" | "CLOSED"
```

## 2. Core models (Pydantic, `backend/app/models.py`)

```python
class Address(BaseModel):
    raw: str                      # as typed by customer
    flat_house: str | None = None
    building: str | None = None
    street: str | None = None
    landmark: str | None = None
    locality: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    missing_fields: list[str] = []        # e.g. ["flat_house","landmark"]
    issues: list[str] = []                # e.g. ["PINCODE_CITY_MISMATCH"]
    completeness_score: float = 0.0       # 0..1
    lat: float | None = None
    lng: float | None = None

class Customer(BaseModel):
    customer_id: str
    name: str
    phone: str                    # fictional, E.164 "+9198xxxxxx01"
    preferred_language: str = "hi"   # "hi" | "en" | "mr"
    prior_orders: int = 0
    prior_rto: int = 0

class LineItem(BaseModel):
    sku: str
    name: str
    qty: int
    price_inr: int

class Payment(BaseModel):
    mode: PaymentMode
    status: PaymentStatus = "PENDING"
    amount_inr: int               # amount customer owes now
    link_id: str | None = None
    link_url: str | None = None
    offer_id: str | None = None
    paid_at: str | None = None

class RiskReason(BaseModel):
    code: str                     # e.g. "ADDRESS_MISSING_LANDMARK"
    label: str                    # human text: "Landmark missing in address"
    weight: float                 # contribution, positive = riskier

class RiskAssessment(BaseModel):
    score: float                  # 0..1, final
    band: RiskBand
    ml_score: float | None = None # from BigQuery ML, None if unavailable
    rules_score: float
    method: str                   # "bqml+rules" | "rules_only"
    reasons: list[RiskReason]     # top 3-5, sorted by weight desc
    model_version: str | None = None
    scored_at: str

class RiskChange(BaseModel):
    at: str
    trigger: str                  # ORDER_RECEIVED | INTENT_CONFIRMED | INTENT_DECLINED | ADDRESS_UPDATED | PAYMENT_CONFIRMED | PAYMENT_FAILED | NDR_RECEIVED | NDR_STATEMENT_RECORDED
    trigger_label: str
    source: Source
    from_score: float | None = None
    from_band: RiskBand | None = None
    to_score: float
    to_band: RiskBand
    method: str
    ml_score: float | None = None
    rules_score: float
    reasons_added: list[RiskReason] = []
    reasons_removed: list[RiskReason] = []

class Order(BaseModel):
    order_id: str                 # our id "RS-1042"
    merchant_id: str              # "kesar-demo"
    merchant_order_id: str        # merchant's id "KC-88231"
    created_at: str
    state: OrderState
    customer: Customer
    items: list[LineItem]
    order_value_inr: int
    payment: Payment
    address: Address
    address_status: AddressStatus
    intent_status: IntentStatus = "UNKNOWN"
    risk: RiskAssessment | None = None
    risk_history: list[RiskChange] = []
    next_action: str | None = None    # human hint e.g. "Call customer (HIGH risk)"
    ndr_case: "NdrCase | None" = None
    courier_awb: str | None = None
    attempt_count: int = 0
    is_demo_hero: bool = False
    simulated: bool = True            # all MVP orders are synthetic
    updated_at: str

class TimelineEvent(BaseModel):
    event_id: str
    order_id: str
    ts: str
    type: str          # see section 4
    title: str         # short human text for UI
    detail: dict = {}  # structured payload
    channel: Channel
    source: Source
    actor: str         # "gemini-3.8-live" | "gemini-3.8-flash" | "bigquery-ml" | "rules-engine" | "policy-engine" | "merchant" | "courier-sim" | "payment-sim" | "customer"
    simulated: bool = False

class Interaction(BaseModel):      # one call or one chat thread
    interaction_id: str
    order_id: str
    channel: Channel                 # VOICE | WHATSAPP_SIM
    workflow: Workflow
    language: str
    started_at: str
    ended_at: str | None = None
    transcript: list[dict] = []      # {"role":"agent"|"customer","text":str,"ts":str}
    summary: str | None = None
    outcome: str | None = None       # "CONFIRMED_PREPAID" | "CONFIRMED_COD" | "ADDRESS_FIXED" | "DECLINED" | "NO_ANSWER" | "HANDOFF" | "NDR_DISPUTED" ...

class NdrCase(BaseModel):
    case_id: str
    order_id: str
    status: NdrCaseStatus
    attempts: list[dict]             # {"attempt_no":1,"reason":NdrReason,"courier_event_id":str,"ts":str}
    customer_statement: dict | None  # {"courier_visited":"yes|no|unsure","courier_called":"yes|no|unsure","next_slot":str,"notes":str,"source":"customer_reported","ts":str}
    dispute_id: str | None = None
    reattempt_requested_for: str | None = None
    early_rto_requested: bool = False

class Offer(BaseModel):
    offer_id: str                   # "PREPAID50"
    label: str                      # "₹50 off if you pay online now"
    type: str                       # "PREPAID_DISCOUNT" | "PARTIAL_COD"
    value_inr: int                  # 50 (discount) or advance amount for partial COD
    min_band: RiskBand              # offer allowed only at or above this band

class MerchantPolicy(BaseModel):
    merchant_id: str
    merchant_name: str
    thresholds: dict                 # {"medium":0.35,"high":0.60,"very_high":0.85}
    allow_cod_bands: list[RiskBand]  # bands that may ship COD after confirmation, default ["LOW","MEDIUM","HIGH"]
    offers: list[Offer]
    max_contact_attempts: int = 3
    quiet_hours: dict                # {"start":"21:00","end":"09:00","tz":"Asia/Kolkata"}
    early_rto_enabled: bool = True
    early_rto_after_attempts: int = 2
    require_address_readback: bool = True
    ai_call_disclosure: str          # sentence the agent must say at call start
```

Band mapping: `score < medium → LOW; < high → MEDIUM; < very_high → HIGH; else VERY_HIGH`.

## 3. Order state machine (enforced in `services/policy.py::next_state`)

```
RECEIVED --score--> SCORED --route-->
   LOW        -> READY_TO_SHIP            (payment COD_APPROVED if COD)
   MEDIUM     -> AWAITING_CONFIRMATION    (WhatsApp-sim message auto-sent)
   HIGH       -> AWAITING_CALL            (dashboard shows "Call customer")
   VERY_HIGH  -> HELD_FOR_REVIEW          (merchant decides; never silent cancel)

AWAITING_* / HELD_FOR_REVIEW:
   intent DECLINED                                   -> CANCELLED
   READY rule satisfied                              -> READY_TO_SHIP
   no reply after max attempts (demo: fast-forward)  -> escalate one band (MEDIUM->AWAITING_CALL, HIGH->HELD_FOR_REVIEW)

READY rule:  intent_status == CONFIRMED
         AND address_status in {VERIFIED, CORRECTED}
         AND (payment.status == PAID OR (payment.mode == COD AND band in policy.allow_cod_bands))
         -> on READY with COD, set payment.status = COD_APPROVED

READY_TO_SHIP --dispatch(sim)--> SHIPPED --courier event--> OUT_FOR_DELIVERY
OUT_FOR_DELIVERY --DELIVERED--> DELIVERED
OUT_FOR_DELIVERY --NDR--> NDR (NdrCase opened / attempt appended; NDR_RECOVERY outreach suggested)
NDR --reattempt requested--> OUT_FOR_DELIVERY (on next courier event)
NDR --attempt_count >= early_rto_after_attempts AND no customer response AND early_rto_enabled--> RTO_INITIATED
```

## 4. Timeline event types (`TimelineEvent.type`)
`ORDER_RECEIVED, DUPLICATE_IGNORED, ADDRESS_ANALYZED, RISK_SCORED, RISK_RESCORED, ROUTED, WHATSAPP_SENT, WHATSAPP_RECEIVED, CALL_STARTED, CALL_ENDED, INTENT_CONFIRMED, INTENT_DECLINED, ADDRESS_UPDATED, OFFER_SENT, COD_PREFERRED, PAYMENT_LINK_CREATED, PAYMENT_CALLBACK, PAYMENT_CONFIRMED, COD_APPROVED, READY_TO_SHIP, HELD_FOR_REVIEW, MERCHANT_OVERRIDE, SHIPPED, OUT_FOR_DELIVERY, NDR_RECEIVED, NDR_STATEMENT_RECORDED, DISPUTE_FILED, REATTEMPT_REQUESTED, EARLY_RTO_REQUESTED, DELIVERED, RTO_INITIATED, POLICY_BLOCKED, HANDOFF_REQUESTED, ESCALATED`

`POLICY_BLOCKED` is important: when a tool is refused, log it (detail has `tool`, `reason`). Judges love seeing guardrails fire.

## 5. Firestore collections
```
merchants/{merchant_id}                       -> MerchantPolicy
orders/{order_id}                             -> Order
orders/{order_id}/events/{event_id}           -> TimelineEvent
orders/{order_id}/interactions/{id}           -> Interaction
idempotency/{event_id}                        -> {received_at, kind}
payment_links/{link_id}                       -> {order_id, amount_inr, offer_id, status, created_at}
```

## 6. REST API (all JSON). Base: same origin.

### Webhooks (signed: header `X-RTO-Signature: <hex hmac_sha256(raw_body, secret)>`)
| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/webhooks/orders` | `IncomingOrder` (below) | `{order_id, state, risk_band, duplicate: bool}` |
| POST | `/webhooks/courier` | `{event_id, order_id, awb, status: "SHIPPED"\|"OUT_FOR_DELIVERY"\|"NDR"\|"DELIVERED"\|"RTO_INITIATED", ndr_reason?: NdrReason, ts}` | `{ok, state}` |
| POST | `/webhooks/payment` | `{event_id, link_id, status: "SUCCESS"\|"FAILED", amount_inr, ts}` (secret = `PAYMENT_WEBHOOK_SECRET`) | `{ok, payment_status}` |

`IncomingOrder`:
```json
{ "event_id":"evt_001", "merchant_id":"kesar-demo", "merchant_order_id":"KC-88231",
  "customer":{"name":"Priya Deshmukh","phone":"+919800000001","preferred_language":"hi"},
  "items":[{"sku":"KUM-OIL-30","name":"Kumkumadi Face Oil 30ml","qty":1,"price_inr":1499}],
  "payment_mode":"COD", "order_value_inr":1499,
  "address":{"raw":"Near temple, Kothrud, Pune 411038","city":"Pune","pincode":"411038"},
  "created_at":"2026-11-20T10:02:00Z" }
```

### Dashboard API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/orders?state=&band=&limit=50` | list, newest first: `{orders: Order[]}` |
| GET | `/api/orders/{order_id}` | `{order, events: TimelineEvent[], interactions: Interaction[]}` events oldest→newest |
| POST | `/api/orders/{order_id}/actions` | merchant buttons: `{action: "APPROVE_COD"\|"HOLD"\|"CANCEL"\|"DISPATCH"\|"FAST_FORWARD_NO_REPLY", note?}` → `{order}` |
| GET | `/api/policy/{merchant_id}` / PUT same | `MerchantPolicy` |
| GET | `/api/metrics/overview` | `{cod_orders, band_mix:{LOW:n,...}, awaiting:n, ready:n, prepaid_conversions:n, ndr_open:n, interventions:{whatsapp:n, voice:n}}` (live, from Firestore) |
| GET | `/api/metrics/impact` | contents of `data/impact_metrics.json` (simulated/historical, every number has `label`) |
| POST | `/api/address/analyze` | `{raw, city?, pincode?}` → `Address` |
| POST | `/api/demo/reset` | wipes orders, re-seeds `seed_orders.json`, returns `{count}` |
| POST | `/api/demo/new-order` | `{template: "PRIYA_HERO"\|"RAHUL_NDR_HERO"\|"RANDOM"}` → signs + posts to `/webhooks/orders` internally → `{order_id}` |
| POST | `/api/sim/courier` | `{order_id, status, ndr_reason?}` → builds signed courier webhook internally (marks `simulated=true`) |

### Conversation API
| Method | Path | Body → Result |
|---|---|---|
| POST | `/api/voice/session` | `{order_id, workflow: Workflow, language?: "hi"\|"en"\|"mr"}` → `{interaction_id, token, model, config}` where `config` = full Live connect config (system_instruction, tools, response_modalities ["AUDIO"], input/output transcription, speech_config voice) |
| POST | `/api/voice/{interaction_id}/transcript` | `{role, text, ts}` append (batched OK: `{items:[...]}`) |
| POST | `/api/voice/{interaction_id}/end` | `{reason}` → backend summarises transcript with Flash → `{summary, outcome}` |
| POST | `/api/tools/{tool_name}` | `{order_id, interaction_id, args: {...}}` → `ToolResult` |
| POST | `/api/orders/{order_id}/messages` | WhatsApp-sim customer message `{text}` → `{reply_text, actions_taken: ToolResult[], interaction_id}` |
| GET | `/pay/{link_id}` | HTML test-payment page (server-rendered, tiny) with Pay / Fail buttons; button POSTs `/api/pay/{link_id}/complete` `{outcome:"SUCCESS"\|"FAILED"}` which emits a signed `/webhooks/payment` call |

`ToolResult`:
```json
{ "ok": true, "tool": "update_address", "message_for_agent": "Address saved. Read it back to the customer.",
  "data": {...}, "policy_blocked": false, "block_reason": null, "order_state": "AWAITING_CALL" }
```
`message_for_agent` is short, plain language, safe to be spoken/used by the model.

## 7. Agent tools (same names for Gemini Live AND WhatsApp-sim). `order_id` is NOT a model parameter — the client injects it.

```json
[
 {"name":"confirm_intent","description":"Record whether the customer still wants this order. Call only after the customer clearly says yes or no.",
  "parameters":{"type":"object","properties":{
    "confirmed":{"type":"boolean"},
    "reason":{"type":"string","description":"Customer's reason if declining, in their words"}},
   "required":["confirmed"]}},
 {"name":"update_address","description":"Save corrected delivery address fields. Call only after reading the full address back and the customer agreeing.",
  "parameters":{"type":"object","properties":{
    "flat_house":{"type":"string"},"building":{"type":"string"},"street":{"type":"string"},
    "landmark":{"type":"string"},"locality":{"type":"string"},"city":{"type":"string"},"pincode":{"type":"string"},
    "customer_confirmed_readback":{"type":"boolean"}},
   "required":["customer_confirmed_readback"]}},
 {"name":"send_prepaid_offer","description":"Send a merchant-approved prepaid offer and a payment link by SMS/WhatsApp. Payment is NOT complete until the payment provider confirms.",
  "parameters":{"type":"object","properties":{"offer_id":{"type":"string","description":"One of the offer ids given in your instructions"}},"required":["offer_id"]}},
 {"name":"keep_cod","description":"Customer prefers to pay cash on delivery. Record it.","parameters":{"type":"object","properties":{}}},
 {"name":"record_delivery_availability","description":"Save when the customer will be available and any delivery instructions.",
  "parameters":{"type":"object","properties":{"preferred_slot":{"type":"string"},"instructions":{"type":"string"}},"required":["preferred_slot"]}},
 {"name":"record_ndr_statement","description":"Record what the customer says about the failed delivery attempt. This is customer-reported, not proof.",
  "parameters":{"type":"object","properties":{
    "courier_visited":{"type":"string","enum":["yes","no","unsure"]},
    "courier_called":{"type":"string","enum":["yes","no","unsure"]},
    "next_slot":{"type":"string"},"notes":{"type":"string"}},
   "required":["courier_visited","courier_called"]}},
 {"name":"request_reattempt","description":"Ask the courier for a new delivery attempt (and file a dispute if the customer reported no visit).",
  "parameters":{"type":"object","properties":{"slot":{"type":"string"}},"required":["slot"]}},
 {"name":"request_human_handoff","description":"Customer is confused, angry, or asks for a human.","parameters":{"type":"object","properties":{"reason":{"type":"string"}},"required":["reason"]}},
 {"name":"end_call","description":"Call when the conversation is complete. Summarise the outcome in one sentence.",
  "parameters":{"type":"object","properties":{"summary":{"type":"string"}},"required":["summary"]}}
]
```

### Policy checks in `tools/executor.py` (each refusal = `POLICY_BLOCKED` event + `ok:false` + `message_for_agent` telling the model what to say)
- `update_address`: requires `customer_confirmed_readback == true` when `policy.require_address_readback`; pincode must be 6 digits and exist in `pincodes.json` (or Maps check); if pincode→city mismatch, block with message "Pincode and city don't match; ask again".
- `send_prepaid_offer`: offer_id must exist in policy.offers AND order band ≥ offer.min_band AND payment.mode != PREPAID. Creates payment link (`payment.status = LINK_SENT`, never PAID).
- `keep_cod`: allowed only if band in policy.allow_cod_bands; else block with "This order needs prepaid or merchant review".
- `request_reattempt`: requires open NDR case; if customer_statement.courier_visited == "no" also files dispute (`DISPUTE_FILED`, label "Attempt disputed / customer-reported").
- Contact limits: interactions for order ≤ `max_contact_attempts`.
- After every successful tool: recompute READY rule (section 3).

## 8. Seed data (`backend/app/data/seed_orders.json`)
~30 orders spread over all states/bands + two hero orders:
- **RS-1042 Priya Deshmukh** (hero PREVENT): COD ₹1,499, first-time customer, address "Near Ganesh temple, Kothrud, Pune 411038" (missing flat/building), language hi → scores HIGH, state AWAITING_CALL.
- **RS-1077 Rahul Verma** (hero RECOVER): COD ₹899, MEDIUM, already confirmed + OUT_FOR_DELIVERY, ready for simulated NDR.
Phones are fictional `+91980000xxxx`.
