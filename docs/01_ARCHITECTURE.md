# 01 — ARCHITECTURE

## 0. Strategy in one breath
Official rubric: **Functional product 30%, Technical architecture & engineering quality 20%, Google AI integration depth 20%, Problem-solution alignment 15%, UX & accessibility 10%, Innovation 5%** (see `docs/07_JUDGING.md`). An AI evaluator may also read the repo. Your application deck already won on paper; on Day 2 you must prove it *works*. So the MVP is built around ONE story that runs live end-to-end on Cloud Run in under 4 minutes:

> **Prevent one order, recover another** — Priya's risky COD order is scored, called by Gemini Live in Hindi, her address is fixed and she converts to prepaid (state flips only on the payment callback). Rahul's order hits an NDR, the agent records a customer-reported "courier never came", files a dispute and books a reattempt.

Everything else (policies page, impact page, WhatsApp-sim) supports that story. Anything that doesn't is cut.

## 1. MVP architecture (what we actually build in 24h)

```mermaid
flowchart LR
  subgraph EXT[Simulated external systems]
    MS[Merchant order sim<br/>/api/demo/new-order]
    CS[Courier sim<br/>/api/sim/courier]
    PS[Test payment page<br/>/pay/:link]
  end

  subgraph CR[Cloud Run: rto-shield (FastAPI + React build)]
    WH[Signed webhooks<br/>HMAC + idempotency]
    ING[Ingest & normalise<br/>one Order record]
    ADDR[Address intelligence]
    RISK[Risk engine<br/>BQML + rules + reasons]
    POL[Policy engine<br/>risk ladder + guardrails]
    TOOLS[Typed tool executor]
    WA[WhatsApp-sim brain]
    VS[Voice session service<br/>ephemeral tokens + prompts]
    TL[Timeline / audit]
    UI[Merchant Control Tower<br/>React]
  end

  subgraph G[Google AI]
    FL[Gemini 3.8 Flash<br/>extraction, classification, summaries]
    LV[Gemini 3.8 Live<br/>real-time voice, function calling]
    BQML[BigQuery ML<br/>boosted-tree COD risk]
    MAPS[Maps Geocoding /<br/>Address Validation (optional)]
  end

  subgraph D[Data]
    FS[(Firestore<br/>orders, events, policy)]
    BQ[(BigQuery<br/>20k synthetic history)]
  end

  MS-->WH; CS-->WH; PS-->WH
  WH-->ING-->ADDR-->RISK-->POL
  ADDR-->FL; ADDR-.->MAPS
  RISK-->BQML; BQML---BQ
  POL-->WA-->FL
  POL-->TOOLS
  WA-->TOOLS
  UI-- "Call customer" -->VS-->UI
  UI<== "WebSocket audio (ephemeral token)" ==>LV
  LV-- "tool calls via browser" -->TOOLS
  TOOLS-->POL
  TOOLS-->TL-->FS
  ING-->FS
  UI-- "poll 2s" -->FS
```

### Why these choices
| Decision | Choice | Reason |
|---|---|---|
| Services | ONE Cloud Run service | 24h. One deploy, one URL, no CORS, no service-to-service auth. |
| Voice transport | Browser ⇄ Gemini Live WebSocket directly, with **ephemeral token** minted by backend | Google's recommended client-to-server pattern; avoids proxying audio through Python; lowest latency. Teammate plays the customer on a laptop mic (headphones!). |
| Tool calls from voice | Browser receives `toolCall` → POSTs `/api/tools/{name}` → backend policy check → result back to Live via `sendToolResponse` | Keeps the "Gemini proposes, typed tools decide" principle; the backend is the only writer. |
| WhatsApp | In-app **simulated** chat (clearly labelled) | Real WhatsApp Business API needs Meta verification — impossible overnight. Same tools, same Flash brain, so swapping in the real API is an adapter change. |
| Telephony | Browser "phone" UI, no PSTN | Deck already says "WebRTC demo, telephony bridge for production". Be explicit about it. |
| Payments | Built-in test payment page + signed callback | Proves the guardrail "paid only after provider callback" with zero external dependency. Razorpay test mode = stretch. |
| Risk model | BigQuery ML `BOOSTED_TREE_CLASSIFIER` on 20k synthetic orders + `ML.EXPLAIN_PREDICT` for reasons, blended with transparent rules; rules-only fallback | Real Google ML in the loop, explainable, and never blocks the demo if BQ is slow (3s timeout). |
| Live updates | 2-second polling | Firestore listeners in the browser need Firebase auth setup; polling is boring and reliable. |
| Event bus | FastAPI `BackgroundTasks` (MVP) | Pub/Sub, Workflows, Cloud Tasks are in the *target* architecture slide. Don't build them tonight. |
| Local dev | `REPO_BACKEND=memory` | Frontend/voice devs never wait for GCP access. |

### Google services actually used in the MVP (say this list to judges)
Gemini 3.8 Live API · Gemini 3.8 Flash (structured output) · BigQuery + BigQuery ML (boosted tree + explainability) · Firestore · Cloud Run · Cloud Build · Secret Manager · Cloud Logging · Google AI Studio (prompt iteration) · Google Antigravity (build) · Maps Platform Geocoding/Address Validation (optional, India is in preview for Address Validation) .

Every timeline event carries an `actor` field (`gemini-3.8-live`, `gemini-3.8-flash`, `bigquery-ml`, `policy-engine`…). The UI shows it as a small chip, so judges *see* Google AI working on each step.

## 2. Target (production) architecture — present, don't build
Keep the 5-column slide from your application deck (Load Balancing/Cloud Armor/API Gateway → Cloud Run + Pub/Sub + Workflows + Cloud Tasks → Gemini Live/Flash + Vertex AI/BQML → Firestore/BigQuery/DLP/Logging/Looker). In the pitch, show MVP vs target side by side with a "built tonight" highlight. Honesty about the gap scores better than over-claiming.

## 3. Key flows

### 3.1 Order ingest → score → route
1. `POST /webhooks/orders` verifies HMAC, checks `idempotency/{event_id}` (duplicate → `DUPLICATE_IGNORED`, 200).
2. Normalise to `Order` (state RECEIVED) → event `ORDER_RECEIVED`.
3. `services/address.analyze()` → Gemini Flash structured extraction into fields + missing_fields; pincode/city check against `pincodes.json`; completeness score → `ADDRESS_ANALYZED` (actor gemini-3.8-flash).
4. `services/risk.score()`:
   - rules_score from transparent rules (COD, first order, prior RTO, missing flat/landmark, pincode RTO tier, high value, late-night order, PIN mismatch) each with a reason.
   - ml_score from BQML `ML.PREDICT` on a one-row query (timeout 3s). Reasons enriched from `ML.EXPLAIN_PREDICT` top attributions mapped to human labels.
   - final = 0.6·ml + 0.4·rules if ML available and customer has history-like features; else rules only (`method: rules_only`). → `RISK_SCORED` (actor bigquery-ml / rules-engine).
5. `services/policy.route()` → band → state + `next_action` → `ROUTED`. MEDIUM auto-sends WhatsApp-sim opener (`WHATSAPP_SENT`).

### 3.2 HIGH-risk voice call (hero)
1. Merchant clicks **Call Priya** → `POST /api/voice/session {order_id, workflow: PRE_DISPATCH, language: "hi"}`.
2. Backend builds the system instruction from order context + risk reasons + approved offers + disclosure line, creates an ephemeral token (uses=1, expires 30 min), returns token + full config.
3. Browser connects with `@google/genai` `ai.live.connect({model, config})` using the token as apiKey; streams mic as PCM16 16kHz; plays 24kHz PCM output; shows live transcription both sides.
4. Model calls tools → browser → `/api/tools/...` → executor → policy → timeline → `ToolResult` → `sendToolResponse`. Timeline in the right panel updates live (poll).
5. `send_prepaid_offer` creates `/pay/{link_id}`; the UI shows a "Customer's phone" mock with the SMS link; teammate clicks it, pays (test) → signed `/webhooks/payment` → `PAYMENT_CONFIRMED` → READY rule → `READY_TO_SHIP`.
6. `end_call` → `/api/voice/{id}/end` → Flash summary stored.

### 3.3 NDR recovery (hero 2)
1. Dashboard **Simulate courier → NDR: Customer unavailable** on RS-1077 → signed courier webhook (simulated=true) → state NDR, NdrCase OPEN, `NDR_RECEIVED` (courier_reported).
2. Merchant clicks **Recovery call** (workflow NDR_RECOVERY) — or uses WhatsApp-sim for speed.
3. Agent asks whether courier visited/called → `record_ndr_statement` (customer_reported) → `request_reattempt` → `DISPUTE_FILED` + `REATTEMPT_REQUESTED`, badge "Attempt disputed / customer-reported".
4. Second scenario: second NDR + **Fast-forward: no reply** → policy `early_rto_enabled` & attempts ≥ 2 → `EARLY_RTO_REQUESTED` → `RTO_INITIATED`.

## 4. Prompt architecture (voice)
System instruction = static persona block + dynamic order block, built server-side in `services/voice.py`:
- Persona: "You are Asha, the order-confirmation assistant for {merchant_name}. You speak natural Hinglish/Hindi (or English if the customer switches). Warm, brief sentences, one question at a time."
- Mandatory opening: disclosure (`policy.ai_call_disclosure`) + order summary.
- Goals in order, driven by `risk.reasons` (only ask about what's actually risky).
- Hard rules: never claim payment received; never invent delivery ETA/rider location; read back full address before `update_address`; only offer listed offer_ids; if customer declines, call `confirm_intent(false)` politely, no pressure; call `end_call` at end.
- Tool results: obey `message_for_agent`.
Iterate this prompt in **Google AI Studio** first (screenshot it for the pitch — "Use of Google AI").

## 5. Risks & mitigations (technical)
| Risk | Mitigation |
|---|---|
| Live API audio glitches / echo | Headphones; reuse Google's official `gemini-live-api-examples` audio worklets; test on venue Wi-Fi early; mobile hotspot backup. |
| Ephemeral token SDK mismatch | Fallback: `/api/voice/session` returns a token created with `http_options={"api_version":"v1alpha"}`; last resort for demo only: dev proxy endpoint. |
| Hindi/Marathi quality | Demo in Hindi (documented supported); Marathi only if tested by H12. |
| BigQuery latency | 3s timeout → rules-only; cache predictions on the order. |
| Venue internet down | Recorded backup video of the full story by H18. |
| Gemini rate limits | Paid-tier API key; Flash calls only on ingest/messages, not per poll. |
