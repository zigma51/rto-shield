# B — AI & voice prompts (P2). One Antigravity conversation each.
Always start with: "Read AGENTS.md and docs/02_CONTRACTS.md first. Contracts are law."

Reference material the agent may consult (tell it to read before coding):
- The `gemini-live-api-dev` Agent Skill in `.agents/skills/` (copied from github.com/google-gemini/gemini-skills) — Antigravity loads it on demand for Live API work.
- Official sample: github.com/google-gemini/gemini-live-api-examples → `gemini-live-ephemeral-tokens-websocket` (audio worklets, token flow). Reuse its audio capture/playback approach; credit it in a comment.
- Gemini Live facts (verified Nov 2026): model `gemini-3.8-live`; input audio raw PCM16 mono 16 kHz, MIME `audio/pcm;rate=16000`; output PCM16 mono 24 kHz; send via `sendRealtimeInput({audio: {data, mimeType}})` (keys `audio`/`video`/`text`, never `media`); function calling is NON_BLOCKING (async) by default on 3.8 Live; respond with `session.sendToolResponse({functionResponses:[{id, name, response}]})`, response may include `scheduling: "INTERRUPT" | "WHEN_IDLE" | "SILENT"`; enable `inputAudioTranscription` and `outputAudioTranscription`; on `serverContent.interrupted` flush the playback queue; one response modality per session (use AUDIO); audio-only sessions ~15 min; ephemeral tokens are created server-side with `client.auth_tokens.create(config={uses:1, expire_time, new_session_expire_time})` and passed to the browser as the apiKey. SDK `@google/genai` >= 2.3.0, `google-genai` >= 2.3.0.

---
## B1 — Standalone Gemini Live voice client (H1–H5) — strongest model
Build `frontend/src/voice/` as a reusable module + the `/voice-lab` page to test it.
1. `voice/audio.ts`: mic capture via AudioWorklet → downsample to 16 kHz PCM16 → base64 chunks (~40 ms); playback queue for 24 kHz PCM16 with `flush()`; input level meter value.
2. `voice/LiveCall.ts` class: `connect({token, model, config})` using `new GoogleGenAI({apiKey: token, httpOptions:{apiVersion:'v1alpha'}})` → `ai.live.connect(...)` (if v1alpha fails, try default; log which worked). Callbacks: `onTranscript(role, text, isFinal)`, `onToolCall(calls) => Promise<responses>`, `onStatus('connecting'|'live'|'agent-speaking'|'ended'|'error')`, `onError`. Handles `toolCall` messages: awaits handler, sends `sendToolResponse`. Handles `interrupted`. `hangup()` closes session + mic.
3. Temporary backend helper (until B2): `POST /api/voice/session` returns a token for a hardcoded test config (system prompt "You are a friendly Hindi-speaking assistant", one dummy tool `get_time`).
4. `/voice-lab` page: Start/Stop, status pill, two-column live transcript (Agent / Customer), mic level, tool-call log panel.
Acceptance: speak Hindi, get spoken Hindi back < ~1.5 s; barge-in stops agent audio; dummy tool round-trips and is shown in log; no API key in browser bundle (grep dist).

---
## B2 — Voice session service + prompt builder (H6–H10)
Implement `services/voice.py` and `routers/voice.py` per CONTRACTS section 6.
1. `build_system_instruction(order, policy, workflow, language) -> str` using the template below. Inject only the risk reasons that apply; list allowed offers (filtered by `policy.allowed_offer`) with ids and labels.
2. `POST /api/voice/session`: check contact limits (`max_contact_attempts`) → create `Interaction` (channel VOICE) → event CALL_STARTED (actor gemini-3.8-live) → create ephemeral token (uses 1, expire 30 min, new_session 2 min) → return `{interaction_id, token, model: GEMINI_LIVE_MODEL, config}`. `config` = `{responseModalities:["AUDIO"], systemInstruction, tools:[{functionDeclarations: TOOLS}], inputAudioTranscription:{}, outputAudioTranscription:{}, speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:"Kore"}}}}` (camelCase for JS). Filter tools by workflow: PRE_DISPATCH = confirm_intent, update_address, send_prepaid_offer, keep_cod, record_delivery_availability, request_human_handoff, end_call; NDR_RECOVERY = record_ndr_statement, request_reattempt, record_delivery_availability, request_human_handoff, end_call.
3. Transcript append + `/end`: on end, Gemini Flash (structured output `{summary: str, outcome: str}`) summarises transcript; save; event CALL_ENDED (detail summary, outcome, duration).
4. Frontend glue `voice/useOrderCall(orderId, workflow)`: gets session, connects LiveCall, forwards tool calls to `POST /api/tools/{name}` with `{order_id, interaction_id, args}`, returns `{result: ToolResult}` as the function response; on `end_call` result → hangup after the agent finishes speaking (wait for playback queue empty); batches transcript to backend every 2 s.
5. Kick-off: right after connect, send a client text turn "<call connected>" so the agent speaks first.

### System instruction template (PRE_DISPATCH)
```
You are "Asha", a voice assistant calling on behalf of {merchant_name}, an Indian D2C brand.
Speak natural, warm Hindi mixed with common English words (Hinglish). If the customer speaks English, switch to English. Use short sentences. Ask ONE question at a time. Never rush.

OPENING (say this first, then wait): "{ai_call_disclosure}" Then: greet {customer_first_name} and say you are calling about their order of {item_summary} worth ₹{order_value} on cash on delivery.

YOUR GOALS, in this order. Only do the ones listed:
{goal_lines}
  # built from risk reasons, e.g.
  # 1. Confirm they placed this order and still want it -> confirm_intent.
  # 2. Address is missing: {missing_fields_hindi}. Ask for exactly these. Then read the FULL address back slowly and ask "Sahi hai?" Only after yes -> update_address(customer_confirmed_readback=true).
  # 3. Offer prepaid: {offer_lines}. If they agree -> send_prepaid_offer(offer_id). Tell them the link is sent and the order is confirmed for dispatch once payment completes. If they prefer cash -> keep_cod.
  # 4. Ask when they'll be available for delivery -> record_delivery_availability.

HARD RULES
- Never say a payment is received. Payment is confirmed only by the payment system.
- Never invent delivery dates, rider location or courier details.
- Only offer the offers listed above. Never invent discounts.
- If the customer declines the order, respect it: call confirm_intent(confirmed=false, reason) and close politely. No pressure.
- If confused, angry, or asks for a human -> request_human_handoff.
- After every tool call, follow the "message_for_agent" in the tool result.
- When done, thank them and call end_call with a one-sentence summary.

ORDER CONTEXT (do not read IDs aloud): order {order_id}; items {items}; current address on file: "{address_raw}"; language preference {language}.
```
### NDR_RECOVERY template (same style)
Goals: explain a delivery attempt was marked "{ndr_reason_human}" today; ask whether the courier visited or called (record_ndr_statement — customer-reported, do not argue or accuse the courier); ask next available slot; request_reattempt(slot); confirm cash/prepaid readiness. Rules: say "main courier company ko aapki baat bata dungi" — never promise the courier will comply.

Acceptance: Priya call works from Order Detail end-to-end with real tools; transcripts & summary saved; token never reused.

---
## B3 — Address intelligence with Gemini Flash (H6–H10)
`services/address.py` + `services/gemini_text.py`.
1. `gemini_text.generate_json(prompt, schema: type[BaseModel], system=None) -> BaseModel | None` using `google-genai` client, model `GEMINI_TEXT_MODEL`, `response_mime_type="application/json"`, `response_schema=schema`, temperature 0.1, timeout 8 s; returns None on failure.
2. `analyze(raw, city, pincode) -> Address`: Flash extracts flat_house, building, street, landmark, locality, city, state, pincode from Indian addresses (Hindi/Hinglish words like "ke paas", "gali", "nagar", "chawl", "society"; Devanagari allowed). Then deterministic checks: pincode is 6 digits; lookup `data/pincodes.json` (D4 makes it: pincode → {city, state, rto_tier}); mismatch → issue `PINCODE_CITY_MISMATCH`; missing_fields among [flat_house, building/street, landmark]; completeness = filled_required/required. Fallback when Flash fails: regex-based (pincode, "near"/"ke paas" → landmark) — must never raise.
   Optional (only if MAPS_API_KEY set): Geocoding API call with `components=country:IN|postal_code:{pin}` to fill lat/lng and confirm locality; Address Validation API with regionCode "IN" is preview for India — treat its verdict as advisory.
3. `recompute(address)` used after update_address.
4. `POST /api/address/analyze` real. Event ADDRESS_ANALYZED actor gemini-3.8-flash detail {missing_fields, issues, completeness}.
5. Build an eval: `backend/tests/address_eval.json` with 15 messy Indian addresses + expected fields; script prints accuracy. Iterate the extraction prompt in Google AI Studio and paste the final prompt into code (screenshot AI Studio for the pitch).

---
## B4 — WhatsApp-sim brain (H12–H16)
`services/whatsapp.py`, `routers/messages.py`.
1. `send_opener(order)`: Interaction channel WHATSAPP_SIM; templated Hinglish message: order summary, "Reply HAAN to confirm, NAHI to cancel", plus a line about missing address details if any, plus prepaid offer if allowed. Event WHATSAPP_SENT (actor policy-engine, simulated true).
2. `POST /api/orders/{id}/messages {text}`: append customer message; Gemini Flash structured output:
   `{intent: "CONFIRM"|"DECLINE"|"CHANGE_ADDRESS"|"WANTS_PREPAID"|"KEEP_COD"|"QUESTION"|"NDR_STATEMENT"|"UNCLEAR", address_fields: {...partial}, ndr: {courier_visited, courier_called, next_slot}|null, question: str|null, confidence: float}`.
   Map to executor tools (channel WHATSAPP_SIM). For address changes over chat, treat the customer's typed fields as confirmed readback (chat is written) — set `customer_confirmed_readback=true`. Low confidence (<0.6) or UNCLEAR → ask a clarifying question, no tool.
3. Reply text: Flash generates a short Hinglish reply grounded ONLY in the ToolResults (`message_for_agent`) and order facts; never claims payment success.
4. Return `{reply_text, actions_taken, interaction_id}`; events WHATSAPP_RECEIVED (customer_reported) / WHATSAPP_SENT.
Acceptance: "haan bhej do, flat B-204 Sai Residency hai" → INTENT_CONFIRMED + ADDRESS_UPDATED in one message; "maine pay kar diya" → no PAID state, reply says it will update once payment is confirmed.
