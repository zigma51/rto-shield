// OWNER: B
/** Reusable Gemini Live bidirectional voice session client for Voice Lab and Order Detail. */
import { GoogleGenAI } from '@google/genai'
import type {
  FunctionCall as SdkFunctionCall,
  LiveConnectConfig,
  LiveServerMessage,
  Session,
} from '@google/genai'
import { Player, startMic } from './audio'

export type CallStatus = 'idle' | 'connecting' | 'live' | 'agent-speaking' | 'ended' | 'error'

export interface FunctionCall {
  id: string
  name: string
  args: Record<string, unknown>
}

export interface LiveCallHandlers {
  onStatus(s: CallStatus): void
  onTranscript(role: 'agent' | 'customer', text: string): void
  onToolCall(call: FunctionCall): Promise<Record<string, unknown>>
  onEndRequested?(): void
  onLevel?(rms: number): void
  onError(message: string): void
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

export class LiveCall {
  private readonly handlers: LiveCallHandlers
  private session: Session | null = null
  private player: Player | null = null
  private stopMic: (() => void) | null = null
  private status: CallStatus = 'idle'
  private closing = false
  private audioChunkCount = 0
  private turnCompleteCount = 0

  constructor(handlers: LiveCallHandlers) {
    this.handlers = handlers
  }

  /** Connect to Gemini Live using a single-use ephemeral token and start mic streaming. */
  async connect(opts: {
    token: string
    model: string
    config: Record<string, unknown>
    kickoffText?: string
  }): Promise<void> {
    this.releaseResources()
    this.closing = false
    this.audioChunkCount = 0
    this.turnCompleteCount = 0
    this.setStatus('connecting')

    try {
      this.player = new Player()
      const ai = new GoogleGenAI({
        apiKey: opts.token,
        httpOptions: { apiVersion: 'v1alpha' },
      })

      const session = await ai.live.connect({
        model: opts.model,
        config: opts.config as LiveConnectConfig,
        callbacks: {
          onopen: () => {
            // Session resolves once setupComplete arrives; mic starts immediately after connect().
          },
          onmessage: (msg: LiveServerMessage) => {
            this.handleMessage(msg)
          },
          onerror: (event: ErrorEvent) => {
            const msg = event.message || 'Live session error'
            this.fail(msg)
          },
          onclose: (event: CloseEvent) => {
            const unexpected = !this.closing && event.code !== 1000 && event.code !== 1005
            const reason = event.reason?.trim()
            this.releaseResources()
            if (this.status === 'error' || this.status === 'ended') {
              return
            }
            if (unexpected && reason) {
              this.setStatus('error')
              this.handlers.onError(`Connection closed (${event.code}): ${reason}`)
            } else {
              this.setStatus('ended')
            }
          },
        },
      })

      if (this.closing) {
        try {
          session.close()
        } catch {
          // Ignore close errors during teardown.
        }
        return
      }

      this.session = session
      this.setStatus('live')

      const stopMic = await startMic(
        (b64) => {
          if (this.closing || !this.session) return
          this.session.sendRealtimeInput({
            audio: { data: b64, mimeType: 'audio/pcm;rate=16000' },
          })
        },
        (rms) => {
          this.handlers.onLevel?.(rms)
        },
      )

      if (this.closing) {
        stopMic()
        return
      }
      this.stopMic = stopMic

      if (opts.kickoffText) {
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: opts.kickoffText }] }],
          turnComplete: true,
        })
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start live voice call'
      this.fail(message)
    }
  }

  /** Terminate the live session and release microphone and audio playback resources. */
  hangup(): void {
    this.closing = true
    this.releaseResources()
    if (this.status !== 'ended') {
      this.setStatus('ended')
    }
  }

  /** Wait until all scheduled agent audio finishes playing, or until timeoutMs elapses. */
  async waitForPlaybackIdle(timeoutMs = 5000): Promise<void> {
    const deadline = Date.now() + timeoutMs
    while (this.player?.isPlaying() && Date.now() < deadline) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 50)
      })
    }
  }

  private setStatus(next: CallStatus): void {
    if (this.status === next) return
    this.status = next
    this.handlers.onStatus(next)
  }

  private fail(message: string): void {
    this.closing = true
    this.releaseResources()
    if (this.status !== 'error') {
      this.setStatus('error')
      this.handlers.onError(message)
    }
  }

  private releaseResources(): void {
    if (this.stopMic) {
      this.stopMic()
      this.stopMic = null
    }
    this.handlers.onLevel?.(0)
    if (this.player) {
      this.player.close()
      this.player = null
    }
    if (this.session) {
      const s = this.session
      this.session = null
      try {
        s.close()
      } catch {
        // Ignore errors when closing an already closed socket.
      }
    }
  }

  private handleMessage(msg: LiveServerMessage): void {
    if (this.closing) return

    const content = msg.serverContent
    if (content) {
      if (content.interrupted) {
        this.player?.flush()
        this.setStatus('live')
      }

      const parts = content.modelTurn?.parts ?? []
      for (const part of parts) {
        const inline = part.inlineData
        if (inline?.data && (!inline.mimeType || inline.mimeType.startsWith('audio/'))) {
          this.audioChunkCount += 1
          this.player?.enqueue(inline.data)
          this.setStatus('agent-speaking')
        }
      }

      if (content.inputTranscription?.text) {
        this.handlers.onTranscript('customer', content.inputTranscription.text)
      }
      if (content.outputTranscription?.text) {
        this.handlers.onTranscript('agent', content.outputTranscription.text)
      }

      if (content.turnComplete) {
        this.turnCompleteCount += 1
        this.setStatus('live')
      }
    }

    const calls = msg.toolCall?.functionCalls
    if (calls && calls.length > 0) {
      void this.handleToolCalls(calls)
    }
  }

  private async handleToolCalls(calls: SdkFunctionCall[]): Promise<void> {
    for (const fc of calls) {
      if (this.closing || !this.session) return
      const call: FunctionCall = {
        id: fc.id ?? '',
        name: fc.name ?? '',
        args: (fc.args ?? {}) as Record<string, unknown>,
      }
      let response: Record<string, unknown>
      try {
        response = await this.handlers.onToolCall(call)
      } catch (err) {
        response = {
          error: err instanceof Error ? err.message : 'Tool execution failed',
        }
      }
      if (this.closing || !this.session) return
      this.session.sendToolResponse({
        functionResponses: [
          {
            id: call.id,
            name: call.name,
            response,
          },
        ],
      })
      if (call.name === 'end_call' && response.ok !== false) {
        void this.drainThenEnd()
      }
    }
  }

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
}
