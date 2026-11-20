// OWNER: B
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api } from '../../lib/api'
import type { Order, TranscriptLine } from '../../lib/types'
import { LiveCall } from '../../voice/LiveCall'
import type { CallStatus, FunctionCall } from '../../voice/LiveCall'

export type PanelCallStatus = CallStatus | 'ending'
export interface CallLine { id: number; role: 'agent' | 'customer'; text: string }
export interface ToolLogItem { id: string; name: string; ok: boolean; blocked: boolean; message: string }

const UNAVAILABLE_MSG = 'Voice is unavailable right now. Use the customer chat instead.'
const MIC_PERMISSION_MSG = 'Microphone permission is needed. Allow it in the browser and try again.'
const KICKOFF_TEXT = 'The call is connected. Begin with your mandatory opening now.'

function formatStartError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 501 || err.status === 502 || err.status === 503) return UNAVAILABLE_MSG
    return err.message || 'Unable to start voice call.'
  }
  return err instanceof Error ? err.message : 'Unable to start voice call.'
}

function formatLiveError(message: string): string {
  return /permission|NotAllowed/i.test(message) ? MIC_PERMISSION_MSG : message
}

/** Manages a Gemini Live voice call session, transcript sync, tool execution, and teardown. */
export function useLiveCall(order: Order) {
  const [status, setStatus] = useState<PanelCallStatus>('idle')
  const [lines, setLines] = useState<CallLine[]>([])
  const [level, setLevel] = useState(0)
  const [tools, setTools] = useState<ToolLogItem[]>([])
  const [summary, setSummary] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const liveRef = useRef<LiveCall | null>(null)
  const interactionIdRef = useRef<string | null>(null)
  const finishedRef = useRef(true)
  const syncTimerRef = useRef<number | null>(null)
  const nextLineIdRef = useRef(1)
  const currentLineRef = useRef<{ role: 'agent' | 'customer'; text: string } | null>(null)
  const pendingLinesRef = useRef<TranscriptLine[]>([])

  const stopSyncTimer = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearInterval(syncTimerRef.current)
      syncTimerRef.current = null
    }
  }, [])

  const flushTranscript = useCallback(async (includeCurrent: boolean) => {
    if (includeCurrent && currentLineRef.current?.text.trim()) {
      pendingLinesRef.current.push({ ...currentLineRef.current, ts: new Date().toISOString() })
      currentLineRef.current = null
    }
    const id = interactionIdRef.current
    if (!id || pendingLinesRef.current.length === 0) return
    const batch = pendingLinesRef.current.splice(0)
    try { await api.voiceTranscript(id, batch) } catch { console.warn('Voice transcript sync failed') }
  }, [])

  const finish = useCallback(async (reason: string) => {
    if (finishedRef.current) return
    finishedRef.current = true
    stopSyncTimer()
    liveRef.current?.hangup()
    liveRef.current = null
    setLevel(0)
    const id = interactionIdRef.current
    if (!id) { setStatus('ended'); return }
    setStatus('ending')
    await flushTranscript(true)
    try {
      const res = await api.voiceEnd(id, reason)
      setSummary(res.summary); setOutcome(res.outcome)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save call summary.')
    } finally { setStatus('ended') }
  }, [flushTranscript, stopSyncTimer])

  const hangup = useCallback(() => { void finish('merchant hung up') }, [finish])

  const start = useCallback(async (language: 'hi' | 'en') => {
    stopSyncTimer()
    liveRef.current?.hangup()
    liveRef.current = null
    interactionIdRef.current = null
    currentLineRef.current = null
    pendingLinesRef.current = []
    finishedRef.current = false
    setLines([]); setTools([]); setSummary(null); setOutcome(null); setError(null); setLevel(0)
    setStatus('connecting')

    const workflow = order.state === 'NDR' ? 'NDR_RECOVERY' : 'PRE_DISPATCH'
    try {
      const session = await api.voiceSession(order.order_id, workflow, language)
      interactionIdRef.current = session.interaction_id
      const live = new LiveCall({
        onStatus: (next) => {
          if (finishedRef.current) return
          if (next === 'ended') { void finish('connection closed'); return }
          if (next === 'error') stopSyncTimer()
          setStatus(next)
        },
        onTranscript: (role, text) => {
          const cur = currentLineRef.current
          if (cur && cur.role === role) {
            cur.text += text
            setLines((prev) => prev.length ? [...prev.slice(0, -1), { ...prev[prev.length - 1], text: cur.text }] : prev)
            return
          }
          if (cur?.text.trim()) pendingLinesRef.current.push({ ...cur, ts: new Date().toISOString() })
          currentLineRef.current = { role, text }
          const id = nextLineIdRef.current++
          setLines((prev) => [...prev, { id, role, text }])
        },
        onToolCall: async (call: FunctionCall) => {
          const res = await api.callTool(call.name, order.order_id, session.interaction_id, call.args)
          const itemId = call.id || `${call.name}-${Date.now()}`
          setTools((prev) => [...prev, { id: itemId, name: call.name, ok: res.ok, blocked: res.policy_blocked, message: res.block_reason || res.message_for_agent }])
          if (call.name === 'end_call') {
            window.setTimeout(() => { void live.waitForPlaybackIdle(6000).then(() => finish('agent ended the call')) }, 0)
          }
          return { ok: res.ok, message: res.message_for_agent, data: res.data }
        },
        onLevel: (rms) => setLevel(rms),
        onError: (msg) => { stopSyncTimer(); setError(formatLiveError(msg)) },
      })
      liveRef.current = live
      syncTimerRef.current = window.setInterval(() => { void flushTranscript(false) }, 4000)
      await live.connect({ token: session.token, model: session.model, config: session.config, kickoffText: KICKOFF_TEXT })
    } catch (err) {
      finishedRef.current = true; stopSyncTimer()
      setError(formatStartError(err))
      setStatus('error')
    }
  }, [finish, flushTranscript, order.order_id, order.state, stopSyncTimer])

  useEffect(() => () => {
    finishedRef.current = true; stopSyncTimer()
    liveRef.current?.hangup(); liveRef.current = null
  }, [order.order_id, stopSyncTimer])

  return { status, lines, level, tools, summary, outcome, error, start, hangup }
}
