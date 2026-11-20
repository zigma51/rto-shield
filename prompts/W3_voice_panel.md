# W3-VOICE-FE (C4b) — AI call panel on the order page (Nelson, branch `feat/voice-panel`, strongest model, medium effort, ~1.5 h)
Frontend only. Replaces the content of `CallPanelSlot.tsx` with a working call panel that uses the existing `LiveCall` client and the backend routes from `W3_voice_backend.md` (Suraj's branch `feat/voice-backend`). You can build and lint it now; the live end-to-end test needs that backend merged. Until then `/api/voice/session` answers 501 and your panel must show a clear "Voice is unavailable" message instead of crashing.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b, `frontend/src/voice/LiveCall.ts`, `frontend/src/voice/audio.ts`, `frontend/src/voice/API_NOTES.md`, `frontend/src/pages/VoiceLab.tsx` (how `LiveCall` is driven and how its status chip is styled; copy that approach), `frontend/src/components/CallPanelSlot.tsx`, `frontend/src/pages/OrderDetail.tsx` (where the panel sits), `frontend/src/lib/{api.ts,types.ts}` (`api.voiceSession`, `api.voiceTranscript`, `api.voiceEnd`, `api.callTool`, `ToolResult`, `TranscriptLine`).

## Allowed paths
`frontend/src/components/CallPanelSlot.tsx` (keep the file name and the exported name `CallPanelSlot` and its prop `{ order: Order }` so `OrderDetail.tsx` needs no change) and these NEW files, each starting with `// OWNER: B`: `frontend/src/components/call/CallControls.tsx`, `call/LiveTranscript.tsx`, `call/useLiveCall.ts`.
Do NOT edit `LiveCall.ts`, `audio.ts`, `api.ts`, `types.ts`, `OrderDetail.tsx`, `package.json` or anything outside `frontend/src`. No new dependencies.

## 1. Hook `call/useLiveCall.ts`
`export function useLiveCall(order: Order)` returns `{ status, lines, level, tools, summary, outcome, error, start(language), hangup }`:
- `status`: `CallStatus` from `LiveCall`, plus a local `'ending'` while the end route runs (type it as `CallStatus | 'ending'`).
- `lines`: `{ id: number; role: 'agent' | 'customer'; text: string }[]`. `LiveCall.onTranscript` delivers incremental chunks: append to the last line when its role is the same, otherwise start a new line.
- `tools`: log of `{ id: string; name: string; ok: boolean; blocked: boolean; message: string }` for every tool call (show newest last).
- `start(language: 'hi' | 'en')`: workflow is `order.state === 'NDR' ? 'NDR_RECOVERY' : 'PRE_DISPATCH'`. Call `api.voiceSession(order.order_id, workflow, language)`; on failure set `error` (use the HTTP error text; for 501/502/503 the message is "Voice is unavailable right now. Use the customer chat instead."; for 409 show the server message, which is the contact-limit rule). On success create `new LiveCall(handlers)` and `connect({ token, model, config, kickoffText: 'The call is connected. Begin with your mandatory opening now.' })`.
- `onToolCall(call)`: `const res = await api.callTool(call.name, order.order_id, interactionId, call.args)`; push into `tools`; return the response object `{ ok: res.ok, message: res.message_for_agent, data: res.data }`. If `call.name === 'end_call'`: after returning the response, run `await live.waitForPlaybackIdle(6000)` then `finish('agent ended the call')` (see below); do this without blocking the tool response (start it in a `setTimeout(…, 0)` or un-awaited promise).
- Transcript sync: buffer finished lines and POST them with `api.voiceTranscript(interactionId, items)` every 4 seconds while live and once more in `finish`. Items are `{ role, text, ts: new Date().toISOString() }`. Never POST an empty batch. Errors here are ignored silently (log to console only).
- `hangup()` = `finish('merchant hung up')`. `finish(reason)`: idempotent (a ref guard); `live.hangup()`; flush transcript; set status `'ending'`; `const r = await api.voiceEnd(interactionId, reason)`; set `summary`/`outcome` from the response; status `'ended'`. If the end route fails, still show status `'ended'` and a small error note.
- On `LiveCall` status `'error'` call `onError` message into `error`; if the error text mentions permission/NotAllowed, replace it with "Microphone permission is needed. Allow it in the browser and try again."
- Cleanup on unmount: `live.hangup()` without calling the end route again if already finished.
- Keep each file under 150 lines; helpers go in the hook file.

## 2. UI (`CallPanelSlot.tsx`, `call/CallControls.tsx`, `call/LiveTranscript.tsx`)
Card titled "Customer contact" (`<section aria-labelledby>`), same classes as the other cards.
- **Idle**: heading text depends on the workflow: "AI call" for pre-dispatch, "Recovery call" for NDR. A language `<select>` (Hindi / English, default from `order.customer.preferred_language`, falling back to Hindi) with a visible `<label>`, and a primary button "Start AI call" (NDR: "Start recovery call"). Enabled only when `order.state` is one of `AWAITING_CONFIRMATION, AWAITING_CALL, HELD_FOR_REVIEW, NDR`; otherwise disabled with visible hint text "Calls are available while an order awaits the customer or has a failed delivery." Note under the button: "Use headphones to avoid echo. The microphone is only used during the call."
- **Connecting / live / agent-speaking**: a status chip with text (never colour alone): "Connecting…", "Live — listening", "Agent speaking" (same styling approach as `VoiceLab.tsx`), a level meter (`aria-hidden` bar whose width follows `level`) and a red "Hang up" button (`type="button"`, visible focus ring). Show `<LiveTranscript lines>` as a `role="log"` `aria-live="polite"` list: each line prefixed with the word "Agent:" or "Customer:". Below it, a compact "Actions taken" list from `tools`: each row shows the tool name in words (confirm_intent → "Intent recorded", update_address → "Address saved", send_prepaid_offer → "Payment link sent", keep_cod → "COD preferred", record_ndr_statement → "Customer statement recorded", request_reattempt → "Reattempt requested", request_human_handoff → "Handed to a person", record_delivery_availability → "Delivery slot saved", end_call → "Call ended") and, when `blocked` is true, an amber row with the words "Blocked by policy:" and the message text.
- **Ending**: text "Wrapping up…" with the Hang up button disabled.
- **Ended**: shows the outcome (words, e.g. CONFIRMED_PREPAID → "Prepaid link sent (payment pending)", CONFIRMED_COD → "Staying COD", ADDRESS_FIXED → "Address fixed", DECLINED → "Customer declined", HANDOFF → "Handed to a person", NDR_DISPUTED → "Attempt disputed (customer-reported)", NO_ANSWER → "No answer", other → "Call finished") and the summary paragraph, plus a "Start another call" button. The order timeline and risk cards already refresh through the page's 2-second poll, so do not call any refresh function.
- **Error**: `<ErrorNote>`-style message with the hook's `error` and, for the unavailable case, a link to `/customer/{order.order_id}` ("Open customer chat instead").
- Keep the existing "Open customer chat (demo)" link at the bottom in every state.

## 3. Quality (checked by reviewer)
Semantic landmarks, headings, labelled controls, keyboard operable, visible focus, contrast AA, status never by colour alone, no `any`, no unused imports, no inline `style` except the level-meter width, first-line doc comment on every exported function and component. Do not store the token anywhere (state or storage) beyond passing it to `connect`. Do not log tokens or transcripts to the console.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Then, once `feat/voice-backend` is merged and you have pulled main: run the backend with a real key in `.env` (`REPO_BACKEND=memory`), reset the demo, open `/orders/RS-1042`, click "Start AI call" with headphones on, answer the agent in Hindi, say your address is "Flat 12, Shivaji Nagar, Pune 411005", and agree to a prepaid offer. Report: did the agent open with the disclosure; which actions appeared in "Actions taken"; what the timeline shows (CALL_STARTED, ADDRESS_UPDATED, PAYMENT_LINK_CREATED, CALL_ENDED); the outcome text. If you could not run a live call, write "NOT live-tested" explicitly.
Commits: `feat: live call hook`, `feat: call panel`.
