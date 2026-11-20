# W1-LIVE (B1) — Gemini Live voice client + Voice Lab (Nelson, branch `feat/live-client`, strongest model, ~3 h)

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md`, `docs/02_CONTRACTS.md` §6–7, `.agents/skills/gemini-live-api-dev/SKILL.md` (if present), then current `frontend/src/lib/*`.

## Allowed paths
`frontend/src/voice/**`, `frontend/src/pages/VoiceLab.tsx`, `backend/app/routers/voice.py` (temporary test endpoint only), `backend/app/services/voice.py` (only the `create_test_session` function below), `backend/tests/test_voice_lab.py`.

## 0. API verification (MANDATORY before writing code — paste results in report)
The Live API is new; do not trust memory. Confirm each item from the installed SDKs and write what you found in `frontend/src/voice/API_NOTES.md`:
1. `grep -n "live" node_modules/@google/genai/dist/genai.d.ts | head -80` → exact names of: `ai.live.connect` params (`model`, `config`, `callbacks`), callback names (`onopen`, `onmessage`, `onerror`, `onclose`), session methods (`sendRealtimeInput`, `sendClientContent`, `sendToolResponse`, `close`), and `LiveServerMessage` fields (`serverContent.modelTurn.parts[].inlineData`, `serverContent.interrupted`, `serverContent.turnComplete`, `serverContent.inputTranscription`, `serverContent.outputTranscription`, `toolCall.functionCalls[]` with `id`, `name`, `args`).
2. Python: `python -c "from google import genai; c=genai.Client(api_key='x'); print([m for m in dir(c.auth_tokens) if not m.startswith('_')])"` and `python -c "from google.genai import types; print(types.CreateAuthTokenConfig.model_fields.keys())"` → exact token-creation call and config field names.
3. Model name: `GEMINI_LIVE_MODEL` from settings (default `gemini-3.8-live`). If the token creation or connect fails with "model not found", list available models with `client.models.list()` filtered for "live" and STOP; report the list. Do not substitute a model yourself.
If any name differs from this spec, use the SDK's real name and note it in API_NOTES.md.

## 1. Backend: temporary test session (B2 replaces this later)
In `services/voice.py` add:
```python
def create_test_session() -> dict:
    """Mint a single-use ephemeral Live token for the Voice Lab page."""
```
- `client = genai.Client(api_key=settings.gemini_api_key, http_options={"api_version": "v1alpha"})`
- token: `uses=1`, `expire_time = now + 30 min`, `new_session_expire_time = now + 2 min` (timezone-aware UTC datetimes), field names as verified in step 0.
- Return `{"token": token.name, "model": settings.gemini_live_model, "config": TEST_CONFIG}` where TEST_CONFIG (camelCase keys, for the JS SDK):
```python
TEST_CONFIG = {
  "responseModalities": ["AUDIO"],
  "systemInstruction": "Aap ek friendly Hindi-speaking assistant hain. Chhote sentences mein Hinglish mein baat karein. Agar user time pooche to get_time tool call karein.",
  "inputAudioTranscription": {},
  "outputAudioTranscription": {},
  "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}},
  "tools": [{"functionDeclarations": [{"name": "get_time", "description": "Returns the current time in India.", "parameters": {"type": "OBJECT", "properties": {}}}]}],
}
```
In `routers/voice.py` add `POST /api/voice/test-session` → `create_test_session()`; if `gemini_api_key` is empty return 503 `{"detail": "GEMINI_API_KEY not set"}`. Leave the three contract voice routes as 501.
Test `test_voice_lab.py`: with empty key → 503 (no network).

## 2. `frontend/src/voice/audio.ts`
- `export async function startMic(onChunk: (b64: string) => void, onLevel: (rms: number) => void): Promise<() => void>`
  - `getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })`
  - `AudioContext({ sampleRate: 16000 })`; load an AudioWorklet from `new URL('./pcm-recorder.worklet.js', import.meta.url)` that posts Float32 frames; convert to Int16 little-endian; batch to ~40 ms (640 samples) and base64-encode; compute RMS for level.
  - Returns a stop function that stops tracks and closes the context.
- `frontend/src/voice/pcm-recorder.worklet.js`: plain JS `AudioWorkletProcessor` registered as `"pcm-recorder"`, posts `inputs[0][0]` copies.
- `export class Player` for 24 kHz PCM16: `constructor()` creates `AudioContext({ sampleRate: 24000 })`; `enqueue(b64: string)` decodes base64 → Int16 → Float32 → `AudioBuffer`, schedules at `max(ctx.currentTime, nextStart)`; `flush()` stops all scheduled sources and resets `nextStart`; `isPlaying(): boolean`; `close()`.
(If you reuse code from Google's `gemini-live-api-examples`, add a comment crediting it.)

## 3. `frontend/src/voice/LiveCall.ts`
```ts
export type CallStatus = 'idle' | 'connecting' | 'live' | 'agent-speaking' | 'ended' | 'error'
export interface FunctionCall { id: string; name: string; args: Record<string, unknown> }
export interface LiveCallHandlers {
  onStatus(s: CallStatus): void
  onTranscript(role: 'agent' | 'customer', text: string): void   // incremental text chunks
  onToolCall(call: FunctionCall): Promise<Record<string, unknown>>  // returns the response object
  onLevel?(rms: number): void
  onError(message: string): void
}
export class LiveCall {
  constructor(handlers: LiveCallHandlers)
  connect(opts: { token: string; model: string; config: Record<string, unknown>; kickoffText?: string }): Promise<void>
  hangup(): void
  waitForPlaybackIdle(timeoutMs?: number): Promise<void>
}
```
Behaviour:
- `new GoogleGenAI({ apiKey: token, httpOptions: { apiVersion: 'v1alpha' } })`, then `ai.live.connect({ model, config, callbacks })`.
- On open: status `live`; start mic → each chunk `session.sendRealtimeInput({ audio: { data, mimeType: 'audio/pcm;rate=16000' } })`. If `kickoffText`, send it with `sendClientContent({ turns: [{ role: 'user', parts: [{ text: kickoffText }] }], turnComplete: true })` so the agent speaks first.
- On message: audio parts → `player.enqueue`, status `agent-speaking`; `interrupted` → `player.flush()`; `turnComplete` → status `live`; input/output transcription → `onTranscript('customer'|'agent', text)`; `toolCall.functionCalls` → for each: `const response = await onToolCall(call)` then `session.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response }] })`.
- Errors/close: status `error`/`ended`; always release mic and player.
- Never log the token.

## 4. `frontend/src/pages/VoiceLab.tsx`
- Fetch `POST /api/voice/test-session` (add `voiceTestSession()` to a NEW file `frontend/src/voice/labApi.ts`; do not edit lib/api.ts).
- UI: heading "Voice lab", Start / Hang up buttons (`aria-label`s), status pill with text, mic level meter (`<meter>` with label), two-column transcript (Agent / Customer) inside `<section aria-live="polite" aria-label="Live captions">`, tool-call log list showing name, args, response.
- `onToolCall` for `get_time` returns `{ time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) }`; any other name returns `{ error: 'unknown tool' }`.
- Show a note: "Use headphones to avoid echo."

## Verify (paste output + observations)
```bash
cd backend && pytest -q tests/test_voice_lab.py && cd ..
cd frontend && npm run lint && npm run typecheck && npm run build
grep -rn "AIza" dist || echo "no keys in bundle"
```
Manual (run backend with `GEMINI_API_KEY` exported, frontend `npm run dev`, open /voice-lab with headphones):
1. Say "Namaste, aap kaun ho?" → Hindi audio reply. Record approximate latency.
2. Interrupt while it talks → audio stops within ~0.5 s.
3. Ask "abhi kitne baje hain?" → `get_time` appears in tool log and the agent speaks the time.
4. Captions show both sides.
Report each as PASS/FAIL. If the token or connection fails, paste the exact error and stop.

Commits: `feat: live audio pipeline`, `feat: voice lab page`.
