# P0-BACKEND — Backend skeleton (Suraj, branch `p0/backend`, strongest model, ~45 min)

## Read first (in order)
1. `prompts/00_AGENT_RULES.md`
2. `AGENTS.md`
3. `docs/02_CONTRACTS.md`

## Goal
A runnable FastAPI backend whose models, routes and repository interface match the contracts exactly. Business logic is stubbed with clearly marked `TODO(<prompt-id>)` lines so later branches only fill in function bodies.

## Allowed paths
`backend/**`, `scripts/**`, `samples/**`, `ml/.gitkeep`, `docs/CONTRACT_CHANGES.md`, `Dockerfile`, `.dockerignore`, `.gitignore`, `requirements-dev.txt`, `ruff.toml`.
Do NOT create anything under `frontend/`.

## Step 1 — Files to create (exactly these; every `.py` file starts with `# OWNER: A` or `# OWNER: B` as shown)

```
backend/requirements.txt
backend/app/__init__.py                     # OWNER: A (empty)
backend/app/main.py                         # OWNER: A
backend/app/config.py                       # OWNER: A
backend/app/models.py                       # OWNER: A
backend/app/security.py                     # OWNER: A  (HMAC helper)
backend/app/repo/__init__.py                # OWNER: A
backend/app/repo/base.py                    # OWNER: A
backend/app/repo/memory_repo.py             # OWNER: A
backend/app/repo/firestore_repo.py          # OWNER: A  (stub class only; TODO(A1))
backend/app/services/__init__.py            # OWNER: A (empty)
backend/app/services/timeline.py            # OWNER: A
backend/app/services/pipeline.py            # OWNER: A  TODO(A1)
backend/app/services/risk.py                # OWNER: A  TODO(A2)
backend/app/services/policy.py              # OWNER: A  TODO(A2)
backend/app/services/payments.py            # OWNER: A  TODO(A3)
backend/app/services/courier.py             # OWNER: A  TODO(A4)
backend/app/services/address.py             # OWNER: B  TODO(B3)
backend/app/services/gemini_text.py         # OWNER: B  TODO(B3)
backend/app/services/voice.py               # OWNER: B  TODO(B2)
backend/app/services/whatsapp.py            # OWNER: B  TODO(B4)
backend/app/tools/__init__.py               # OWNER: A (empty)
backend/app/tools/executor.py               # OWNER: A  TODO(A3)
backend/app/routers/__init__.py             # OWNER: A (empty)
backend/app/routers/webhooks.py             # OWNER: A
backend/app/routers/orders.py               # OWNER: A
backend/app/routers/demo.py                 # OWNER: A
backend/app/routers/policy.py               # OWNER: A
backend/app/routers/metrics.py              # OWNER: A
backend/app/routers/tools.py                # OWNER: A
backend/app/routers/pay.py                  # OWNER: A
backend/app/routers/address.py              # OWNER: B
backend/app/routers/voice.py                # OWNER: B
backend/app/routers/messages.py             # OWNER: B
backend/app/data/.gitkeep
backend/tests/__init__.py
backend/tests/conftest.py
backend/tests/test_health.py
backend/tests/test_webhooks.py
backend/tests/test_contract_shapes.py
samples/order_priya.json
scripts/simulate.sh
ml/.gitkeep
docs/CONTRACT_CHANGES.md                    # one line: "# Contract change proposals (append below)"
requirements-dev.txt
ruff.toml
Dockerfile
.dockerignore
.gitignore
```

## Step 2 — Exact contents

### backend/requirements.txt
```
fastapi>=0.115
uvicorn[standard]>=0.30
pydantic>=2.7
pydantic-settings>=2.3
google-genai>=2.3.0
google-cloud-firestore>=2.16
google-cloud-bigquery>=3.25
httpx>=0.27
python-multipart>=0.0.9
```
### requirements-dev.txt
```
pytest>=8
ruff>=0.6
```
### ruff.toml
```toml
line-length = 110
target-version = "py312"
[lint]
select = ["E", "F", "I", "B", "UP"]
ignore = ["B008"]
```

### backend/app/config.py
```python
# OWNER: A
"""Application settings loaded from environment variables."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All runtime configuration. Defaults are safe for local memory-mode runs."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_text_model: str = "gemini-3.8-flash"
    gemini_live_model: str = "gemini-3.8-live"
    gcp_project: str = ""
    repo_backend: str = "memory"          # "memory" | "firestore"
    bq_dataset: str = "rto_shield"
    use_bqml: bool = False
    webhook_secret: str = "dev-secret"
    payment_webhook_secret: str = "dev-pay-secret"
    public_base_url: str = "http://localhost:8000"
    maps_api_key: str = ""
    demo_mode: bool = True
    default_merchant_id: str = "kesar-demo"


@lru_cache
def get_settings() -> Settings:
    """Return the cached settings instance."""
    return Settings()
```

### backend/app/models.py
Implement EVERY enum and model from `docs/02_CONTRACTS.md` sections 1 and 2 exactly. Enums are `typing.Literal` aliases with the exact names (`PaymentMode`, `PaymentStatus`, `RiskBand`, `IntentStatus`, `AddressStatus`, `OrderState`, `Channel`, `Source`, `Workflow`, `NdrReason`, `NdrCaseStatus`). Models are Pydantic v2 `BaseModel`s with the exact field names, types and defaults shown in the contract (`Address, Customer, LineItem, Payment, RiskReason, RiskAssessment, NdrCase, Order, TimelineEvent, Interaction, Offer, MerchantPolicy`). Define `NdrCase` before `Order` so `Order.ndr_case: NdrCase | None = None` needs no forward reference. Use `Field(default_factory=list/dict)` for mutable defaults.

Then add these API models (exact names and fields):
```python
class IncomingCustomer(BaseModel):
    name: str
    phone: str
    preferred_language: str = "hi"

class IncomingAddress(BaseModel):
    raw: str
    city: str | None = None
    pincode: str | None = None

class IncomingOrder(BaseModel):
    event_id: str
    merchant_id: str
    merchant_order_id: str
    customer: IncomingCustomer
    items: list[LineItem]
    payment_mode: PaymentMode
    order_value_inr: int
    address: IncomingAddress
    created_at: str

class OrderWebhookResponse(BaseModel):
    order_id: str
    state: OrderState
    risk_band: RiskBand | None = None
    duplicate: bool = False

class CourierEvent(BaseModel):
    event_id: str
    order_id: str
    awb: str
    status: Literal["SHIPPED", "OUT_FOR_DELIVERY", "NDR", "DELIVERED", "RTO_INITIATED"]
    ndr_reason: NdrReason | None = None
    ts: str

class PaymentEvent(BaseModel):
    event_id: str
    link_id: str
    status: Literal["SUCCESS", "FAILED"]
    amount_inr: int
    ts: str

class OkStateResponse(BaseModel):
    ok: bool
    state: OrderState | None = None

class PaymentWebhookResponse(BaseModel):
    ok: bool
    payment_status: PaymentStatus | None = None

class OrdersResponse(BaseModel):
    orders: list[Order]

class OrderDetailResponse(BaseModel):
    order: Order
    events: list[TimelineEvent]
    interactions: list[Interaction]

class OrderActionRequest(BaseModel):
    action: Literal["APPROVE_COD", "HOLD", "CANCEL", "DISPATCH", "FAST_FORWARD_NO_REPLY"]
    note: str | None = None

class OrderResponse(BaseModel):
    order: Order

class MetricsOverview(BaseModel):
    cod_orders: int = 0
    band_mix: dict[str, int] = Field(default_factory=dict)
    awaiting: int = 0
    ready: int = 0
    prepaid_conversions: int = 0
    ndr_open: int = 0
    interventions: dict[str, int] = Field(default_factory=lambda: {"whatsapp": 0, "voice": 0})

class AddressAnalyzeRequest(BaseModel):
    raw: str
    city: str | None = None
    pincode: str | None = None

class ResetResponse(BaseModel):
    count: int

class NewOrderRequest(BaseModel):
    template: Literal["PRIYA_HERO", "RAHUL_NDR_HERO", "RANDOM"]

class NewOrderResponse(BaseModel):
    order_id: str

class SimCourierRequest(BaseModel):
    order_id: str
    status: Literal["SHIPPED", "OUT_FOR_DELIVERY", "NDR", "DELIVERED", "RTO_INITIATED"]
    ndr_reason: NdrReason | None = None

class VoiceSessionRequest(BaseModel):
    order_id: str
    workflow: Workflow
    language: Literal["hi", "en", "mr"] | None = None

class VoiceSessionResponse(BaseModel):
    interaction_id: str
    token: str
    model: str
    config: dict

class TranscriptItem(BaseModel):
    role: Literal["agent", "customer"]
    text: str
    ts: str

class TranscriptAppend(BaseModel):
    items: list[TranscriptItem]

class VoiceEndRequest(BaseModel):
    reason: str

class VoiceEndResponse(BaseModel):
    summary: str
    outcome: str

class ToolCallRequest(BaseModel):
    order_id: str
    interaction_id: str | None = None
    args: dict = Field(default_factory=dict)

class ToolResult(BaseModel):
    ok: bool
    tool: str
    message_for_agent: str
    data: dict = Field(default_factory=dict)
    policy_blocked: bool = False
    block_reason: str | None = None
    order_state: OrderState | None = None

class MessageRequest(BaseModel):
    text: str

class MessageResponse(BaseModel):
    reply_text: str
    actions_taken: list[ToolResult] = Field(default_factory=list)
    interaction_id: str

class PayCompleteRequest(BaseModel):
    outcome: Literal["SUCCESS", "FAILED"]
```
Note: `/api/voice/{id}/transcript` accepts `TranscriptAppend` only (always a list, even for one item). Record that in `docs/CONTRACT_CHANGES.md` as an applied clarification.

### backend/app/security.py
```python
# OWNER: A
"""Webhook signature helpers (HMAC-SHA256, hex)."""
import hashlib
import hmac


def sign(raw_body: bytes, secret: str) -> str:
    """Return the hex HMAC-SHA256 of raw_body."""
    return hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()


def verify_signature(raw_body: bytes, header_value: str | None, secret: str) -> bool:
    """Constant-time check of the X-RTO-Signature header."""
    if not header_value:
        return False
    return hmac.compare_digest(sign(raw_body, secret), header_value)
```

### backend/app/repo/base.py
Abstract class `Repo(ABC)` with these exact methods (all sync, all `@abstractmethod`, one-line docstrings):
```python
def next_order_id(self) -> str: ...                     # "RS-1001", "RS-1002", ...
def get_order(self, order_id: str) -> Order | None: ...
def list_orders(self, state: str | None = None, band: str | None = None, limit: int = 50) -> list[Order]: ...  # newest created_at first
def save_order(self, order: Order) -> None: ...
def append_event(self, event: TimelineEvent) -> None: ...
def list_events(self, order_id: str) -> list[TimelineEvent]: ...                 # oldest ts first
def save_interaction(self, interaction: Interaction) -> None: ...
def get_interaction(self, interaction_id: str) -> Interaction | None: ...
def list_interactions(self, order_id: str) -> list[Interaction]: ...
def get_policy(self, merchant_id: str) -> MerchantPolicy | None: ...
def save_policy(self, policy: MerchantPolicy) -> None: ...
def check_and_mark_idempotent(self, event_id: str, kind: str) -> bool: ...       # True = first time seen; False = duplicate
def save_payment_link(self, link: dict) -> None: ...
def get_payment_link(self, link_id: str) -> dict | None: ...
def reset_all(self) -> None: ...                                                 # wipe orders, events, interactions, idempotency, links, counter (policies kept)
```
Also in `backend/app/repo/__init__.py`:
```python
# OWNER: A
"""Repository selection."""
from functools import lru_cache

from app.config import get_settings
from app.repo.base import Repo


@lru_cache
def get_repo() -> Repo:
    """Return the singleton repository for the configured backend."""
    if get_settings().repo_backend == "firestore":
        from app.repo.firestore_repo import FirestoreRepo
        return FirestoreRepo()
    from app.repo.memory_repo import MemoryRepo
    return MemoryRepo()
```

### backend/app/repo/memory_repo.py
`class MemoryRepo(Repo)`: full working implementation with dicts and one `threading.Lock` around every method. Counter starts at 1000 so the first `next_order_id()` returns `"RS-1001"`. Store copies (`model_copy(deep=True)`) so callers can't mutate stored objects.

### backend/app/repo/firestore_repo.py
`class FirestoreRepo(Repo)` whose `__init__` and every method raise `NotImplementedError("TODO(A1)")`. Nothing else.

### backend/app/services/timeline.py
```python
# OWNER: A
"""The only way to write timeline events."""
import uuid
from datetime import UTC, datetime

from app.models import Channel, Source, TimelineEvent
from app.repo.base import Repo


def now_iso() -> str:
    """Current UTC time as ISO-8601 with Z suffix."""
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def append_event(repo: Repo, order_id: str, type: str, title: str, channel: Channel, source: Source,
                 actor: str, detail: dict | None = None, simulated: bool = False) -> TimelineEvent:
    """Create, store and return a timeline event; bumps order.updated_at."""
    event = TimelineEvent(event_id=f"ev_{uuid.uuid4().hex[:12]}", order_id=order_id, ts=now_iso(), type=type,
                          title=title, detail=detail or {}, channel=channel, source=source, actor=actor,
                          simulated=simulated)
    repo.append_event(event)
    order = repo.get_order(order_id)
    if order is not None:
        order.updated_at = event.ts
        repo.save_order(order)
    return event
```

### Stub service files
Each stub service contains the module docstring, the `# OWNER` line and these functions whose body is `raise NotImplementedError("TODO(<id>)")` — except where a safe default return is given:
- `pipeline.py`: `process_new_order(repo, order_id: str) -> Order` → TODO(A1)
- `risk.py`: `score(order: Order, policy: MerchantPolicy) -> RiskAssessment` → TODO(A2)
- `policy.py`: `route(repo, order: Order, policy: MerchantPolicy) -> Order`, `apply_ready_rule(repo, order: Order, policy: MerchantPolicy) -> Order`, `escalate(repo, order: Order, policy: MerchantPolicy) -> Order` → TODO(A2)
- `payments.py`: `create_link(repo, order: Order, offer: Offer) -> dict` → TODO(A3)
- `courier.py`: `handle_courier_event(repo, event: CourierEvent, simulated: bool) -> Order` → TODO(A4)
- `address.py`: `analyze(raw: str, city: str | None, pincode: str | None) -> Address` → TODO(B3); `recompute(address: Address) -> Address` → TODO(B3)
- `gemini_text.py`: `generate_json(prompt: str, schema: type[BaseModel], system: str | None = None) -> BaseModel | None` → **returns `None`** (safe default) with comment `TODO(B3)`
- `voice.py`: `build_system_instruction(order, policy, workflow, language) -> str`, `create_session(repo, req: VoiceSessionRequest) -> VoiceSessionResponse` → TODO(B2)
- `whatsapp.py`: `send_opener(repo, order: Order) -> None` → **returns None (no-op)** with `TODO(B4)`; `handle_message(repo, order_id: str, text: str) -> MessageResponse` → TODO(B4)
- `tools/executor.py`: `execute(repo, order_id: str, interaction_id: str | None, tool_name: str, args: dict, channel: Channel) -> ToolResult` → TODO(A3)

### Routers (exact paths from contracts section 6)
Every router is an `APIRouter` with no prefix (full paths written on each route). Every route uses the response model listed. Stubbed routes call the stub service and convert `NotImplementedError` to **HTTP 501** with body `{"detail": "TODO(<id>)"}` using a small helper in each router — never 500.

| File | Method + path | Request | Response model | P0 behaviour |
|---|---|---|---|---|
| webhooks.py | POST `/webhooks/orders` | raw body → `IncomingOrder` | `OrderWebhookResponse` | **Real:** read `await request.body()`, `verify_signature(body, request.headers.get("X-RTO-Signature"), settings.webhook_secret)` else 401; parse; `check_and_mark_idempotent(event_id, "order")` false → 200 `{order_id:"", state:"RECEIVED", duplicate:true}`; else 501 TODO(A1) |
| webhooks.py | POST `/webhooks/courier` | `CourierEvent` | `OkStateResponse` | real signature + idempotency (kind "courier"), then 501 TODO(A4) |
| webhooks.py | POST `/webhooks/payment` | `PaymentEvent` | `PaymentWebhookResponse` | real signature with `payment_webhook_secret` + idempotency (kind "payment"), then 501 TODO(A3) |
| orders.py | GET `/api/orders?state=&band=&limit=50` | query | `OrdersResponse` | **Real** via repo |
| orders.py | GET `/api/orders/{order_id}` | — | `OrderDetailResponse` | **Real**; 404 if missing |
| orders.py | POST `/api/orders/{order_id}/actions` | `OrderActionRequest` | `OrderResponse` | 501 TODO(A1) |
| policy.py | GET `/api/policy/{merchant_id}` | — | `MerchantPolicy` | **Real**; 404 if missing |
| policy.py | PUT `/api/policy/{merchant_id}` | `MerchantPolicy` | `MerchantPolicy` | **Real** save |
| metrics.py | GET `/api/metrics/overview` | — | `MetricsOverview` | return `MetricsOverview()` zeros, `TODO(A4)` |
| metrics.py | GET `/api/metrics/impact` | — | `dict` | return `{"label": "placeholder", "items": []}`, `TODO(A4)` |
| address.py | POST `/api/address/analyze` | `AddressAnalyzeRequest` | `Address` | 501 TODO(B3) |
| demo.py | POST `/api/demo/reset` | — | `ResetResponse` | **Real** minimal: `repo.reset_all()`, re-seed default policy, return `{count: 0}`, `TODO(A1)` for seed orders |
| demo.py | POST `/api/demo/new-order` | `NewOrderRequest` | `NewOrderResponse` | 501 TODO(A1) |
| demo.py | POST `/api/sim/courier` | `SimCourierRequest` | `OkStateResponse` | 501 TODO(A4) |
| voice.py | POST `/api/voice/session` | `VoiceSessionRequest` | `VoiceSessionResponse` | 501 TODO(B2) |
| voice.py | POST `/api/voice/{interaction_id}/transcript` | `TranscriptAppend` | `{"ok": true}` dict | 501 TODO(B2) |
| voice.py | POST `/api/voice/{interaction_id}/end` | `VoiceEndRequest` | `VoiceEndResponse` | 501 TODO(B2) |
| tools.py | POST `/api/tools/{tool_name}` | `ToolCallRequest` | `ToolResult` | 501 TODO(A3) |
| messages.py | POST `/api/orders/{order_id}/messages` | `MessageRequest` | `MessageResponse` | 501 TODO(B4) |
| pay.py | GET `/pay/{link_id}` | — | `HTMLResponse` | 501 TODO(A3) |
| pay.py | POST `/api/pay/{link_id}/complete` | `PayCompleteRequest` | `PaymentWebhookResponse` | 501 TODO(A3) |

Also: GET `/api/health` in `main.py` → `{"ok": true, "repo": settings.repo_backend}`.

### Default policy (in `backend/app/routers/demo.py` as `DEFAULT_POLICY: MerchantPolicy`, also used at startup)
```python
DEFAULT_POLICY = MerchantPolicy(
    merchant_id="kesar-demo",
    merchant_name="Kesar & Co. Ayurveda",
    thresholds={"medium": 0.35, "high": 0.60, "very_high": 0.85},
    allow_cod_bands=["LOW", "MEDIUM", "HIGH"],
    offers=[
        Offer(offer_id="PREPAID50", label="₹50 off if you pay online now", type="PREPAID_DISCOUNT", value_inr=50, min_band="MEDIUM"),
        Offer(offer_id="PREPAID100", label="₹100 off if you pay online now", type="PREPAID_DISCOUNT", value_inr=100, min_band="HIGH"),
        Offer(offer_id="PARTIAL199", label="Pay ₹199 now, rest on delivery", type="PARTIAL_COD", value_inr=199, min_band="HIGH"),
    ],
    max_contact_attempts=3,
    quiet_hours={"start": "21:00", "end": "09:00", "tz": "Asia/Kolkata"},
    early_rto_enabled=True,
    early_rto_after_attempts=2,
    require_address_readback=True,
    ai_call_disclosure="Namaste! Main Kesar & Co. ki taraf se ek AI assistant bol rahi hoon, yeh call aapke order ki confirmation ke liye hai.",
)
```

### backend/app/main.py
- `app = FastAPI(title="RTO Shield AI")`.
- Include routers in this order: webhooks, orders, demo, policy, metrics, tools, pay, address, voice, messages.
- Startup (`lifespan`): if `repo.get_policy("kesar-demo") is None`, save `DEFAULT_POLICY`.
- JSON logging: `logging.basicConfig(level=INFO, format='{"severity":"%(levelname)s","logger":"%(name)s","message":"%(message)s"}')`.
- Static frontend: compute `dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"`. If `dist/index.html` exists, mount `/assets` from `dist/assets` and add a catch-all `GET /{full_path:path}` registered LAST that returns `dist/index.html` for any path not starting with `api/`, `webhooks/` or `pay/` (those return 404). If `dist` does not exist, skip mounting (local backend-only runs must still start).

### Tests
- `conftest.py`: fixture `client` = `TestClient(app)` with env `REPO_BACKEND=memory`; fixture that calls `get_repo().reset_all()` before each test. Helper `signed_post(client, path, payload, secret)` that dumps JSON with `json.dumps(payload).encode()`, signs with `app.security.sign`, posts with header `X-RTO-Signature` and `Content-Type: application/json`.
- `test_health.py`: `/api/health` returns 200 and `ok: true`.
- `test_webhooks.py`: (1) bad signature → 401; (2) valid signature, first time → 501 (TODO(A1)); (3) same `event_id` again → 200 with `duplicate: true`. Mark test (2) with a comment that A1 changes the expectation to 200.
- `test_contract_shapes.py`: `GET /api/policy/kesar-demo` returns the default policy with three offers; `GET /api/orders` returns `{"orders": []}`; `POST /api/demo/reset` returns `{"count": 0}`.

### samples/order_priya.json
Exactly the `IncomingOrder` example JSON from `docs/02_CONTRACTS.md` section 6, but with `"raw": "Near Ganesh temple, Kothrud, Pune 411038"`.

### scripts/simulate.sh (bash, `set -euo pipefail`)
```bash
#!/usr/bin/env bash
# OWNER: A
# Usage: scripts/simulate.sh order samples/order_priya.json
#        scripts/simulate.sh courier RS-1001 NDR CUSTOMER_UNAVAILABLE
set -euo pipefail
BASE_URL="${BASE_URL:-http://localhost:8000}"
SECRET="${WEBHOOK_SECRET:-dev-secret}"
sig() { printf '%s' "$1" | openssl dgst -sha256 -hmac "$SECRET" -hex | sed 's/^.* //'; }
post() { local path="$1" body="$2"; curl -sS -X POST "$BASE_URL$path" -H "Content-Type: application/json" -H "X-RTO-Signature: $(sig "$body")" --data-binary "$body"; echo; }
case "${1:-}" in
  order) body="$(jq -c '.event_id = "evt_" + (now|tostring)' "$2")"; post /webhooks/orders "$body" ;;
  courier) body="$(jq -nc --arg o "$2" --arg s "$3" --arg r "${4:-}" '{event_id:("evt_"+(now|tostring)),order_id:$o,awb:"AWB0000000000",status:$s,ndr_reason:(if $r=="" then null else $r end),ts:(now|todate)}')"; post /webhooks/courier "$body" ;;
  *) echo "usage: $0 order <file> | courier <order_id> <status> [ndr_reason]"; exit 1 ;;
esac
```
`chmod +x scripts/simulate.sh`. Requires `jq` and `openssl` (state this in README).

### Dockerfile (exact)
```dockerfile
FROM node:20-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY --from=web /web/dist frontend/dist
WORKDIR /srv/backend
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}
```
(The image build will only succeed after `p0/frontend` is merged. That is expected; do NOT create frontend files to make it pass.)

### .dockerignore
```
**/node_modules
**/__pycache__
**/.pytest_cache
**/.venv
frontend/dist
.git
.env
```
### .gitignore
```
__pycache__/
.pytest_cache/
.ruff_cache/
.venv/
.env
node_modules/
frontend/dist/
*.log
.DS_Store
```

### README.md
Do not overwrite the existing README. Append a section `## Run the backend locally` with:
```
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt -r requirements-dev.txt
cd backend && REPO_BACKEND=memory uvicorn app.main:app --reload --port 8000
# tests: cd backend && pytest -q ; lint: ruff check backend
# send a signed sample order: scripts/simulate.sh order samples/order_priya.json   (needs jq, openssl)
```

## Step 3 — Verify (run all, paste output)
```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt -r requirements-dev.txt
ruff check backend
cd backend && pytest -q && cd ..
(cd backend && REPO_BACKEND=memory uvicorn app.main:app --port 8000 &) ; sleep 3
curl -s localhost:8000/api/health
curl -s localhost:8000/api/policy/kesar-demo | head -c 300; echo
scripts/simulate.sh order samples/order_priya.json        # expect 501 TODO(A1) body
grep -rn "TODO(" backend/app | wc -l                      # stubs are marked
pkill -f "uvicorn app.main:app" || true
```

## Step 4 — Commit and push
`git add -A && git commit -m "feat: backend skeleton matching contracts" && git push -u origin HEAD`

Final report in the format from `prompts/00_AGENT_RULES.md`.
