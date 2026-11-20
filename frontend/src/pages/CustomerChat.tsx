// OWNER: B
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { ErrorNote } from '../components/ErrorNote'
import { SimulatedTag } from '../components/SimulatedTag'
import { ChatBubble } from '../components/chat/ChatBubble'
import { ChatComposer } from '../components/chat/ChatComposer'
import { QuickReplies } from '../components/chat/QuickReplies'
import { ApiError, api } from '../lib/api'
import { initialsFor, latestChat, quickRepliesFor, visibleMessages } from '../lib/chat'
import { inr } from '../lib/format'
import type { TranscriptLine } from '../lib/types'
import { usePoll } from '../lib/usePoll'

interface SendError { text: string; message: string; retryable: boolean }

/** Simulated customer-facing chat screen for a single order. */
export function CustomerChat() {
  const { id = '' } = useParams<{ id: string }>()
  const { data, error, refresh } = usePoll(() => api.getOrder(id), 2000, [id])
  const [pendingMsgs, setPendingMsgs] = useState<TranscriptLine[]>([])
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<SendError | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nearBottomRef = useRef(true)

  const serverMessages = visibleMessages(latestChat(data?.interactions ?? []))
  const optimistic = pendingMsgs.filter((o) => !serverMessages.some((m) => m.role === 'customer' && m.text === o.text))
  const messages = [...serverMessages, ...optimistic]

  useEffect(() => {
    const el = scrollRef.current
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight
  }, [messages.length, sending, sendError])

  async function sendText(text: string) {
    if (!id) return
    setSendError(null)
    setPendingMsgs((prev) => [...prev, { role: 'customer', text, ts: new Date().toISOString() }])
    setSending(true)
    try {
      await api.sendMessage(id, text)
      await refresh()
    } catch (e) {
      const is501 = e instanceof ApiError && e.status === 501
      setSendError({ text, message: is501 ? 'The assistant is not available yet.' : 'Message could not be sent. Please try again.', retryable: !is501 })
    } finally {
      setSending(false)
    }
  }

  if (error instanceof ApiError && error.status === 404) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
        <p className="text-base font-medium text-slate-800">We couldn&apos;t find this order.</p>
        <Link to="/orders" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
          Back to orders
        </Link>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-slate-100 p-6">
        {error ? <ErrorNote error={error} /> : <p className="text-sm text-slate-600">Loading chat…</p>}
      </div>
    )
  }

  const { order } = data
  const merchantName = order.merchant_id === 'kesar-demo' ? 'Kesar & Co. Ayurveda' : order.merchant_id

  return (
    <div className="min-h-[100dvh] bg-slate-100 sm:flex sm:items-center sm:justify-center sm:p-4">
      <div className="mx-auto flex h-[100dvh] w-full max-w-sm flex-col overflow-hidden bg-white sm:h-[700px] sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-sm">
        <header className="shrink-0 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">{initialsFor(merchantName)}</div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{merchantName}</p>
                <p className="text-xs text-slate-600">AI assistant · simulated chat</p>
              </div>
            </div>
            <SimulatedTag />
          </div>
          <p className="border-t border-teal-100 bg-teal-50 px-3.5 py-1 text-[11px] font-medium text-teal-900">
            Demo simulation — not real WhatsApp. Messages stay inside this demo.
          </p>
          <details className="border-t border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs text-slate-700">
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              <span>Order {order.merchant_order_id} · {inr(order.order_value_inr)}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            </summary>
            <div className="mt-1.5 space-y-0.5 text-slate-600">
              <p>{order.items.map((item) => item.name).join(', ')}</p>
              <p>Payment: {order.payment.mode} ({order.payment.status}) · State: {order.state}</p>
            </div>
          </details>
        </header>

        <main
          ref={scrollRef}
          onScroll={(e) => { nearBottomRef.current = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight < 80 }}
          className="flex-1 min-h-0 overflow-y-auto bg-stone-100 px-3 py-4"
        >
          <div role="log" aria-live="polite" aria-label="Conversation" className="flex flex-col gap-2.5">
            {messages.length === 0 && !sending && (
              <p className="mx-auto my-8 max-w-[260px] text-center text-xs leading-relaxed text-slate-600">
                No messages yet. The assistant writes first for medium-risk orders, or you can say hello below.
              </p>
            )}
            {messages.map((line, idx) => <ChatBubble key={`${line.role}-${line.ts}-${idx}`} line={line} />)}
            {sending && (
              <div role="status" className="flex items-center gap-1.5 self-start rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-700">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-700 motion-safe:animate-pulse" aria-hidden="true" />
                <span>Assistant is typing…</span>
              </div>
            )}
            {sendError && (
              <div role="status" className="self-end rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <p>{sendError.message}</p>
                {sendError.retryable && (
                  <button type="button" onClick={() => void sendText(sendError.text)} className="mt-1 font-semibold text-teal-800 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
                    Retry
                  </button>
                )}
              </div>
            )}
          </div>
        </main>

        <footer className="shrink-0 bg-white">
          {order.state === 'CANCELLED' ? (
            <p className="border-t border-slate-200 bg-slate-50 px-3.5 py-3 text-center text-xs font-medium text-slate-700">This order has been cancelled.</p>
          ) : (
            <>
              <QuickReplies replies={quickRepliesFor(order)} disabled={sending} onSelect={(t) => void sendText(t)} />
              <ChatComposer pending={sending} onSend={(t) => void sendText(t)} />
            </>
          )}
        </footer>
      </div>
    </div>
  )
}
