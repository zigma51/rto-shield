# W3-FLOW-FIX — Voice calls end too early; reattempt and goodbye bugs (Suraj, branch `fix/voice-flow`, strongest model, high effort, ~1.5 h)
Fixes found by tracing the merged voice flows end to end. Four root causes, one branch. Do all four; they reinforce each other.

## Findings (verified on main)
1. **Tool results give the agent no next step.** `message_for_agent` is "Recorded. Thank you.", "Statement recorded.", "Reattempt requested." So after one tool the model considers the job done and calls `end_call` after 1–2 turns.
2. **Prompt goals are too thin.** NDR goals are three bullets; nothing says "ask one question, wait for the answer, only call a tool after the customer answered", and nothing forbids `end_call` before the customer is done.
3. **`request_reattempt` works before any statement was recorded.** Calling it first succeeds with no dispute, then `record_ndr_statement` + `request_reattempt` again produce a second `REATTEMPT_REQUESTED` event. `order.next_action` stays "Contact customer about the failed delivery" after the reattempt is booked.
4. **The hang-up can cut the goodbye.** `useLiveCall` starts `waitForPlaybackIdle` inside `onToolCall`, BEFORE the tool response is sent, so if the agent has not started speaking its goodbye yet the call is closed immediately.
Also: `update_address` is not available in the NDR call, so an `ADDRESS_NOT_FOUND` failure cannot be fixed by voice.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §5, `docs/02_CONTRACTS.md` §7, `backend/app/tools/executor.py`, `backend/app/services/voice.py`, `backend/app/services/whatsapp.py` (how it uses `ToolResult`), `frontend/src/voice/LiveCall.ts`, `frontend/src/components/call/useLiveCall.ts`.

## Allowed paths
`backend/app/tools/executor.py`, `backend/app/services/voice.py`, existing executor and voice tests (find them with `grep -ln "executor\|voice" backend/tests/*.py`; edit only to match the new behaviour), new `backend/tests/test_voice_flow.py`, `frontend/src/voice/LiveCall.ts`, `frontend/src/components/call/useLiveCall.ts`. Nothing else. Do not change contract tool names, parameters or enum values.

## 1. Executor: guidance, guards, idempotency (`executor.py`)
**1a. `next_step` guidance.** Every successful tool result adds a short instruction for the voice agent under `data["next_step"]` (a COPY of the data dict: never mutate `order.ndr_case.customer_statement`, which is stored). Do NOT put it in `message_for_agent` (the WhatsApp reply writer uses that text as facts for customer-visible replies; first check with `grep -n "message_for_agent\|\.data" backend/app/services/whatsapp.py` that `data["next_step"]` is never shown to customers, and if whatsapp builds prompts from `data`, strip `next_step` there by filtering in the executor's WhatsApp path only if needed; otherwise leave whatsapp.py untouched). Texts:
- `confirm_intent` confirmed: "Order confirmed. Continue with the remaining goals, then ask if they need anything else." Declined: "Thank them politely and end the call with end_call."
- `update_address`: "Address saved. Tell the customer it is saved. Continue with the remaining goals."
- `send_prepaid_offer`: "Link sent. Say it only starts payment and is not complete. Ask if they have any question, then continue."
- `keep_cod`: "Noted. Confirm cash on delivery, then ask if they need anything else."
- `record_delivery_availability`: "Slot noted. Repeat it back, then continue."
- `record_ndr_statement`: "Statement recorded as the customer's account, not proof. Now ask what day and time they will be available and any delivery instructions, repeat the slot back, then call request_reattempt."
- `request_reattempt`: "Reattempt requested for <slot>. Tell the customer the courier will try again around then and to keep the phone reachable. Ask if there is anything else, WAIT for the answer, then call end_call."
- `request_human_handoff`: "Tell the customer a person from the merchant will follow up, then call end_call."
**1b. `request_reattempt` guard.** If `order.ndr_case.customer_statement is None`: return `ToolResult(ok=False, tool="request_reattempt", policy_blocked=False, message_for_agent="First ask whether the courier visited and called, record it, then request the reattempt.")` with NO event. Keep the existing `NO_OPEN_NDR` block.
**1c. Idempotent reattempt.** If `ndr_case.status == "REATTEMPT_REQUESTED"` and `reattempt_requested_for` equals the new slot: return ok with the same message and write no new events. A different slot updates the slot and writes one `REATTEMPT_REQUESTED` event. The dispute event is written only once (when `dispute_id` is still None).
**1d. `next_action` stays truthful.** After `record_ndr_statement` set `order.next_action = "Customer contacted; waiting for a reattempt slot"`. After `request_reattempt` set `order.next_action = f"Reattempt requested for {slot}; waiting for courier"`. Save with the order.
**1e. `end_call` guard (voice only).** When `channel == "VOICE"`, refuse `end_call` with `ok=False`, `policy_blocked=False`, NO event, if the goals are clearly unmet:
- `order.ndr_case` exists and status is `OPEN` (no statement recorded yet) → message "Not finished: ask what happened with the delivery and record it before ending."
- `order.ndr_case` exists and status is `CUSTOMER_CONTACTED` (statement but no reattempt) → "Not finished: ask for a delivery slot and request the reattempt before ending."
- no `ndr_case`, `order.intent_status == "UNKNOWN"` and the order is awaiting the customer (state in `AWAITING_CONFIRMATION`, `AWAITING_CALL`, `HELD_FOR_REVIEW`) → "Not finished: ask whether the customer still wants the order and record it before ending."
Allow `end_call` in every other case, including after `request_human_handoff` (the order's `next_action == "Merchant follow-up needed"`) and after a declined intent.

## 2. Prompt (`voice.py::build_system_instruction`, `_NDR_RECOVERY_TOOLS`)
Replace the "Goals" paragraphs with the following (keep persona, opening, facts, offers, language rules). Keep the whole instruction under ~2,600 characters.
`NDR_RECOVERY` goals:
```
Goals, strictly in this order. Ask ONE short question, then stop and wait for the customer to answer before moving on.
1. After the opening, say the courier could not deliver ({reason}) and ask if it is a good time to talk for a minute.
2. Ask what happened: did the delivery person come to the address, and did anyone phone them? Do not call any tool until the customer has answered.
3. Call record_ndr_statement with their answers (yes/no/unsure). Show you understand; say you have noted their account.
4. Ask which day and time they will be available, and any instructions. Repeat the slot back and get a yes.
5. Call request_reattempt with that slot. If it is refused, follow the message you get.
6. Tell them the courier will try again and to keep the phone reachable. Ask "Is there anything else I can help with?" and wait.
7. Only after they say no, thanks or goodbye, call end_call with a one-sentence summary.
```
If the latest NDR reason is `ADDRESS_NOT_FOUND`, add a step between 3 and 4: "Ask for the full address, read it back, and after a clear yes call update_address with customer_confirmed_readback=true." and include `update_address` in the tool declarations for that call (build the NDR tool tuple dynamically; `update_address` only for `ADDRESS_NOT_FOUND`).
`PRE_DISPATCH` goals (same style, include only the steps that apply as today):
```
Goals, strictly in this order. Ask ONE short question, then stop and wait for the answer.
1. After the opening ask: "Do you still want this order?" Call confirm_intent only after a clear yes or no. On no, thank them politely and call end_call.
2. (only if the address has missing parts) Ask for the missing parts one at a time. Then read the FULL address back and ask "Is that correct?" Only after a clear yes call update_address with customer_confirmed_readback=true.
3. (only for COD orders with an allowed offer) Briefly say the offer once and ask if they would like to pay online now. If yes call send_prepaid_offer; if they prefer cash call keep_cod. Do not push.
4. Ask "Is there anything else I can help with?" and wait.
5. Only after they say no, thanks or goodbye, call end_call with a one-sentence summary.
```
Add to the hard rules: "After every tool result, follow its data.next_step." / "Never call end_call before the customer has answered your last question. If end_call is refused, continue the call following its message." / "If the customer is silent, ask once: Hello, can you hear me?"
Tests: the NDR instruction contains "ONE short question" and the numbered steps and not "send_prepaid_offer"; the `ADDRESS_NOT_FOUND` NDR config includes `update_address` and the other NDR config does not; PRE_DISPATCH still lists only allowed offers.

## 3. Frontend: finish the goodbye before hanging up
**`LiveCall.ts`:** add an optional handler `onEndRequested?(): void`. Track `audioChunkCount` (increment when an audio part is enqueued) and a `turnCompleteCount`. In `handleToolCalls`, AFTER `sendToolResponse` for a call named `end_call` (and not before), start `void this.drainThenEnd()`:
```ts
private async drainThenEnd(): Promise<void> {
  const startChunks = this.audioChunkCount
  const t0 = Date.now()
  // wait up to 5s for the agent to start its goodbye
  while (!this.closing && this.audioChunkCount === startChunks && Date.now() - t0 < 5000) await sleep(100)
  // then wait for playback to finish (max 12s total)
  await this.waitForPlaybackIdle(12000)
  await sleep(500)
  if (!this.closing) this.handlers.onEndRequested?.()
}
```
(`sleep` = small local helper.) Do not change behaviour for tools other than `end_call`.
**`useLiveCall.ts`:** remove the `setTimeout(... waitForPlaybackIdle ... finish('agent ended the call'))` block from `onToolCall`; pass `onEndRequested: () => { void finish('agent ended the call') }` to the `LiveCall` handlers. In the response returned to the model, also pass the guidance: `return { ok: res.ok, message: res.message_for_agent, next_step: res.data?.next_step, data: res.data }` (`data` may be typed loosely; keep it type-safe without `any`).
Keep Voice Lab working (`onEndRequested` is optional).

## 4. Tests (`test_voice_flow.py`, memory repo, `TestClient`, no network)
- NDR: statement then reattempt on a fresh `RS-1077` after `POST /api/sim/courier NDR`: both ok, `DISPUTE_FILED` once (when `courier_visited=="no"`), `next_action` updated at each step, `data["next_step"]` present and the stored `customer_statement` does NOT contain a `next_step` key.
- `request_reattempt` before any statement → `ok False`, `policy_blocked False`, no event added, message mentions "First ask".
- Repeating `request_reattempt` with the same slot adds no events; a different slot adds exactly one `REATTEMPT_REQUESTED`.
- `end_call` with `channel="VOICE"` is refused in each of the three unmet cases and allowed after: reattempt requested; intent confirmed; intent declined; handoff. WhatsApp channel `end_call` behaviour unchanged.
- Existing WhatsApp tests still pass (customer-visible replies never contain `next_step` text).
- Existing executor/voice tests: update only assertions that depended on the old terse messages or the old goals text.

## Verify (paste real output)
```bash
ruff check backend && (cd backend && pytest -q)
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Commits: `fix: voice agent guidance and end_call guard`, `fix: reattempt requires statement and is idempotent`, `fix: wait for goodbye before hanging up`.
