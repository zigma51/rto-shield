// OWNER: B
import { AlertTriangle, CheckCircle2, PhoneCall } from 'lucide-react'
import { useId, useState } from 'react'
import type { Order, OrderState } from '../lib/types'
import { CallControls } from './call/CallControls'
import { LiveTranscript } from './call/LiveTranscript'
import { useLiveCall } from './call/useLiveCall'

const CALLABLE_STATES: ReadonlySet<OrderState> = new Set([
  'AWAITING_CONFIRMATION',
  'AWAITING_CALL',
  'HELD_FOR_REVIEW',
  'NDR',
])

const OUTCOME_LABELS: Record<string, string> = {
  CONFIRMED_PREPAID: 'Prepaid link sent (payment pending)',
  CONFIRMED_COD: 'Staying COD',
  ADDRESS_FIXED: 'Address fixed',
  DECLINED: 'Customer declined',
  HANDOFF: 'Handed to a person',
  NDR_DISPUTED: 'Attempt disputed (customer-reported)',
  NO_ANSWER: 'No answer',
}

/** Voice call panel on the order detail page powered by Gemini Live and backend tools. */
export function CallPanelSlot({ order }: { order: Order }) {
  const headingId = useId()
  const defaultLang: 'hi' | 'en' = order.customer.preferred_language === 'en' ? 'en' : 'hi'
  const [language, setLanguage] = useState<'hi' | 'en'>(defaultLang)
  const { status, lines, level, tools, summary, outcome, error, start, hangup } =
    useLiveCall(order)

  const isActive =
    status === 'connecting' ||
    status === 'live' ||
    status === 'agent-speaking' ||
    status === 'ending'
  const canCall = CALLABLE_STATES.has(order.state)
  const isUnavailable = Boolean(error && error.includes('Voice is unavailable'))
  const outcomeLabel = (outcome && OUTCOME_LABELS[outcome]) || 'Call finished'

  return (
    <section
      aria-labelledby={headingId}
      className="card p-5 space-y-4"
    >
      <h2 id={headingId} className="section-title">
        Customer contact
      </h2>

      {status !== 'ended' && (
        <CallControls
          orderState={order.state}
          status={status}
          language={language}
          level={level}
          onLanguageChange={setLanguage}
          onStart={() => void start(language)}
          onHangup={hangup}
        />
      )}

      {status === 'ended' && (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-neem" aria-hidden="true" />
            <span>{outcomeLabel}</span>
          </div>
          {summary && <p className="text-sm text-ink">{summary}</p>}
          <button
            type="button"
            onClick={() => void start(language)}
            disabled={!canCall}
            className="btn-primary inline-flex items-center gap-2 transition-colors duration-150 disabled:cursor-not-allowed"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>Start another call</span>
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
          {isUnavailable && (
            <a
              href={`/customer/${order.order_id}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-neem underline transition-colors duration-150 hover:text-neem-deep"
            >
              Open customer chat instead
            </a>
          )}
        </div>
      )}

      {(isActive || (status === 'ended' && (lines.length > 0 || tools.length > 0))) && (
        <LiveTranscript lines={lines} tools={tools} />
      )}

      <div className="border-t border-slate-100 pt-3">
        <a
          href={`/customer/${order.order_id}`}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary inline-flex items-center justify-center transition-colors duration-150"
        >
          Open customer chat (demo)
        </a>
      </div>
    </section>
  )
}
