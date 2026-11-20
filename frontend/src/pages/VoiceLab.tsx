// OWNER: B
import { useEffect, useRef, useState } from 'react'
import { Headphones, Mic, PhoneCall, PhoneOff, Wrench } from 'lucide-react'
import { LiveCall } from '../voice/LiveCall'
import type { CallStatus, FunctionCall } from '../voice/LiveCall'
import { voiceTestSession } from '../voice/labApi'

interface TranscriptEntry {
  id: number
  text: string
  ts: string
}

interface ToolLogEntry {
  id: string
  name: string
  args: Record<string, unknown>
  response: Record<string, unknown>
  ts: string
}

const STATUS_META: Record<CallStatus, { label: string; badgeClass: string; dotClass: string }> = {
  idle: {
    label: 'Idle',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    dotClass: 'bg-slate-500',
  },
  connecting: {
    label: 'Connecting',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-600 animate-pulse',
  },
  live: {
    label: 'Live — listening',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    dotClass: 'bg-emerald-600 animate-pulse',
  },
  'agent-speaking': {
    label: 'Agent speaking',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-300',
    dotClass: 'bg-teal-700 animate-pulse',
  },
  ended: {
    label: 'Ended',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    dotClass: 'bg-slate-500',
  },
  error: {
    label: 'Error',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    dotClass: 'bg-rose-700',
  },
}

/** Interactive Voice Lab for verifying Gemini Live audio, barge-in, captions, and tool calls. */
export function VoiceLab() {
  const [status, setStatus] = useState<CallStatus>('idle')
  const [level, setLevel] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [agentLines, setAgentLines] = useState<TranscriptEntry[]>([])
  const [customerLines, setCustomerLines] = useState<TranscriptEntry[]>([])
  const [toolLog, setToolLog] = useState<ToolLogEntry[]>([])

  const callRef = useRef<LiveCall | null>(null)
  const lastSpeakerRef = useRef<'agent' | 'customer' | null>(null)
  const nextLineIdRef = useRef(1)

  useEffect(() => {
    return () => {
      callRef.current?.hangup()
      callRef.current = null
    }
  }, [])

  const isActive = status === 'connecting' || status === 'live' || status === 'agent-speaking'
  const statusInfo = STATUS_META[status]

  function appendTranscript(role: 'agent' | 'customer', text: string): void {
    const appendToCurrentTurn = lastSpeakerRef.current === role
    lastSpeakerRef.current = role
    const setter = role === 'agent' ? setAgentLines : setCustomerLines
    const ts = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

    setter((prev) => {
      if (appendToCurrentTurn && prev.length > 0) {
        const last = prev[prev.length - 1]
        return [...prev.slice(0, -1), { ...last, text: `${last.text}${text}` }]
      }
      const id = nextLineIdRef.current
      nextLineIdRef.current += 1
      return [...prev, { id, text, ts }]
    })
  }

  async function handleToolCall(call: FunctionCall): Promise<Record<string, unknown>> {
    const response: Record<string, unknown> =
      call.name === 'get_time'
        ? { time: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) }
        : { error: 'unknown tool' }

    const ts = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    setToolLog((prev) => [
      ...prev,
      {
        id: call.id || `tool-${Date.now()}-${prev.length}`,
        name: call.name,
        args: call.args,
        response,
        ts,
      },
    ])
    return response
  }

  async function handleStart(): Promise<void> {
    if (isActive) return
    setError(null)
    setAgentLines([])
    setCustomerLines([])
    setToolLog([])
    lastSpeakerRef.current = null
    setStatus('connecting')

    try {
      const sessionInfo = await voiceTestSession()
      const call = new LiveCall({
        onStatus: (next) => setStatus(next),
        onTranscript: (role, text) => appendTranscript(role, text),
        onToolCall: (fnCall) => handleToolCall(fnCall),
        onLevel: (rms) => setLevel(rms),
        onError: (message) => setError(message),
      })
      callRef.current = call
      await call.connect({
        token: sessionInfo.token,
        model: sessionInfo.model,
        config: sessionInfo.config,
      })
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Unable to start voice session')
    }
  }

  function handleHangup(): void {
    callRef.current?.hangup()
    callRef.current = null
    setLevel(0)
  }

  const meterValue = Math.min(1, Math.round(level * 200) / 100)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Voice lab</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700">
            <Headphones className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Use headphones to avoid echo.</span>
          </p>
        </div>

        <span
          role="status"
          aria-live="polite"
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${statusInfo.badgeClass}`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${statusInfo.dotClass}`} aria-hidden="true" />
          <span>{statusInfo.label}</span>
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={isActive}
              aria-label="Start voice call"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              <span>Start</span>
            </button>

            <button
              type="button"
              onClick={handleHangup}
              disabled={!isActive}
              aria-label="Hang up voice call"
              className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-900 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 focus-visible:ring-offset-2"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              <span>Hang up</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label
              htmlFor="voice-lab-mic-meter"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-700"
            >
              <Mic className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Mic level</span>
            </label>
            <meter
              id="voice-lab-mic-meter"
              min={0}
              max={1}
              low={0.1}
              high={0.75}
              optimum={0.35}
              value={meterValue}
              aria-label="Microphone input level"
              className="h-3.5 w-36"
            />
            <span className="w-10 text-right font-mono text-xs text-slate-700">
              {Math.round(meterValue * 100)}%
            </span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <span className="font-semibold">Error: </span>
            <span>{error}</span>
          </div>
        )}
      </div>

      <section
        aria-live="polite"
        aria-label="Live captions"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-teal-800">
            Agent
          </h2>
          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1 text-sm">
            {agentLines.length === 0 ? (
              <p className="text-slate-600">Agent captions will appear here.</p>
            ) : (
              agentLines.map((entry) => (
                <div key={entry.id} className="rounded-lg bg-teal-50 px-3 py-2 text-slate-900">
                  <p className="whitespace-pre-wrap">{entry.text}</p>
                  <span className="mt-1 block text-xs text-slate-600">{entry.ts}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-800">
            Customer
          </h2>
          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1 text-sm">
            {customerLines.length === 0 ? (
              <p className="text-slate-600">Your speech captions will appear here.</p>
            ) : (
              customerLines.map((entry) => (
                <div key={entry.id} className="rounded-lg bg-slate-100 px-3 py-2 text-slate-900">
                  <p className="whitespace-pre-wrap">{entry.text}</p>
                  <span className="mt-1 block text-xs text-slate-600">{entry.ts}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <section
        aria-label="Tool call log"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <h2 className="flex items-center gap-2 border-b border-slate-200 pb-2 text-sm font-semibold uppercase tracking-wide text-slate-800">
          <Wrench className="h-4 w-4 text-slate-600" aria-hidden="true" />
          <span>Tool calls</span>
        </h2>

        {toolLog.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No tool calls yet. Try asking &ldquo;abhi kitne baje hain?&rdquo;
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 text-sm">
            {toolLog.map((entry) => (
              <li key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-teal-800">{entry.name}</span>
                  <span className="text-xs text-slate-600">{entry.ts}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-xs font-medium text-slate-700">Args</span>
                    <pre className="mt-0.5 overflow-x-auto rounded bg-slate-100 p-2 font-mono text-xs text-slate-900">
                      {JSON.stringify(entry.args, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-slate-700">Response</span>
                    <pre className="mt-0.5 overflow-x-auto rounded bg-slate-100 p-2 font-mono text-xs text-slate-900">
                      {JSON.stringify(entry.response, null, 2)}
                    </pre>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
