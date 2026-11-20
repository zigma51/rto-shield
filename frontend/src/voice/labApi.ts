// OWNER: B
/** API helper for the Voice Lab temporary ephemeral token endpoint. */

export interface VoiceTestSessionResponse {
  token: string
  model: string
  config: Record<string, unknown>
}

/** Request a single-use ephemeral Gemini Live token from the backend Voice Lab route. */
export async function voiceTestSession(): Promise<VoiceTestSessionResponse> {
  const res = await fetch('/api/voice/test-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  if (!res.ok) {
    let detail = res.statusText || `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { detail?: unknown }
      if (body.detail) detail = String(body.detail)
    } catch {
      // Response body was not JSON.
    }
    throw new Error(detail)
  }
  return (await res.json()) as VoiceTestSessionResponse
}
