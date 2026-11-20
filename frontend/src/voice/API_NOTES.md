# Gemini Live API Verification Notes (W1-LIVE / B1)

Verified directly against installed SDKs in this workspace on 2026-11-20.

## 1. JavaScript SDK (`@google/genai` `^3.6.1`, `node_modules/@google/genai/dist/genai.d.ts`)

- **Client constructor**: `new GoogleGenAI(options: GoogleGenAIOptions)`
  - `apiKey?: string` (used with ephemeral token `auth_tokens/...` on browser runtimes)
  - `httpOptions?: HttpOptions` (`apiVersion: 'v1alpha'` required for ephemeral tokens — SDK switches endpoint to `BidiGenerateContentConstrained?access_token=<token>` when `apiKey` starts with `auth_tokens/`).
- **Connect**: `ai.live.connect(params: LiveConnectParameters): Promise<Session>`
  - `model: string`
  - `config?: LiveConnectConfig` (`responseModalities`, `systemInstruction`, `inputAudioTranscription`, `outputAudioTranscription`, `speechConfig`, `tools`, etc.)
  - `callbacks: LiveCallbacks`
- **`LiveCallbacks`**:
  - `onopen?: (() => void) | null`
  - `onmessage: (e: LiveServerMessage) => void`
  - `onerror?: ((e: ErrorEvent) => void) | null`
  - `onclose?: ((e: CloseEvent) => void) | null`
  - *Runtime note from `dist/web/index.mjs`*: `callbacks.onopen` fires on WebSocket open **before** setup completes and **before** `ai.live.connect(...)` resolves with `Session`. Start streaming audio and send any `kickoffText` right after `await ai.live.connect(...)` resolves so `session` is initialized and `setupComplete` has been received.
- **`Session` methods**:
  - `sendRealtimeInput(params: LiveSendRealtimeInputParameters): void` — accepts `{ audio: { data: string, mimeType: string } }` (`Blob`).
  - `sendClientContent(params: LiveSendClientContentParameters): void` — accepts `{ turns?: ContentListUnion, turnComplete?: boolean }`.
  - `sendToolResponse(params: LiveSendToolResponseParameters): void` — accepts `{ functionResponses: FunctionResponse[] | FunctionResponse }` where each `FunctionResponse` has `{ id?: string, name?: string, response?: Record<string, unknown> }`.
  - `close(): void`
- **`LiveServerMessage` fields**:
  - `serverContent?: LiveServerContent`
    - `modelTurn?: Content` → `parts?: Part[]` → `inlineData?: Blob` (`data?: string`, `mimeType?: string`)
    - `interrupted?: boolean`
    - `turnComplete?: boolean`
    - `inputTranscription?: Transcription` (`text?: string`, `finished?: boolean`)
    - `outputTranscription?: Transcription` (`text?: string`, `finished?: boolean`)
  - `toolCall?: LiveServerToolCall`
    - `functionCalls?: FunctionCall[]` (`id?: string`, `name?: string`, `args?: Record<string, unknown>`)

All JS SDK names match the W1 spec exactly.

## 2. Python SDK (`google-genai` `3.6.1`)

- `c = genai.Client(api_key=..., http_options={"api_version": "v1alpha"})`
- `c.auth_tokens` public members: `['create', 'vertexai']`
- Signature: `c.auth_tokens.create(*, config: CreateAuthTokenConfig | CreateAuthTokenConfigDict | None = None) -> AuthToken`
- `types.CreateAuthTokenConfig.model_fields`:
  - `['http_options', 'expire_time', 'new_session_expire_time', 'uses', 'live_connect_constraints', 'lock_additional_fields']`
  - `uses: int | None`
  - `expire_time: datetime | None` (timezone-aware UTC `datetime`)
  - `new_session_expire_time: datetime | None` (timezone-aware UTC `datetime`)
- `types.AuthToken.model_fields`: `name: str | None`, `expire_time`, `new_session_expire_time`, `uses`.

All Python SDK names match the W1 spec exactly.

## 3. Model name

- Configured via `GEMINI_LIVE_MODEL` in `backend/app/config.py` (default `gemini-3.8-live`).
- Live token-mint / WebSocket connection test requires `GEMINI_API_KEY`, which is not set in the local automated environment; verified via manual Voice Lab check with `GEMINI_API_KEY` exported.
