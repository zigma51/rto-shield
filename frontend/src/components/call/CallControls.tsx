// OWNER: B
import { Headphones, PhoneCall, PhoneOff } from 'lucide-react'
import { useId } from 'react'
import type { OrderState } from '../../lib/types'
import type { PanelCallStatus } from './useLiveCall'

const CALLABLE_STATES: ReadonlySet<OrderState> = new Set([
  'AWAITING_CONFIRMATION',
  'AWAITING_CALL',
  'HELD_FOR_REVIEW',
  'NDR',
])

const ACTIVE_STATUS_META: Record<
  'connecting' | 'live' | 'agent-speaking' | 'ending',
  { label: string; badgeClass: string; dotClass: string }
> = {
  connecting: { label: 'Connecting…', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300', dotClass: 'bg-amber-600 animate-pulse' },
  live: { label: 'Live — listening', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300', dotClass: 'bg-emerald-600 animate-pulse' },
  'agent-speaking': { label: 'Agent speaking', badgeClass: 'bg-teal-100 text-teal-900 border-teal-300', dotClass: 'bg-teal-700 animate-pulse' },
  ending: { label: 'Wrapping up…', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300', dotClass: 'bg-slate-500 animate-pulse' },
}

interface CallControlsProps {
  orderState: OrderState
  status: PanelCallStatus
  language: 'hi' | 'en'
  level: number
  onLanguageChange: (language: 'hi' | 'en') => void
  onStart: () => void
  onHangup: () => void
}

/** Renders idle call setup controls or active call status chip, mic level bar, and hangup button. */
export function CallControls({
  orderState,
  status,
  language,
  level,
  onLanguageChange,
  onStart,
  onHangup,
}: CallControlsProps) {
  const selectId = useId()
  const isNdr = orderState === 'NDR'
  const canCall = CALLABLE_STATES.has(orderState)

  if (
    status === 'connecting' ||
    status === 'live' ||
    status === 'agent-speaking' ||
    status === 'ending'
  ) {
    const info = ACTIVE_STATUS_META[status]
    const meterPct = Math.min(100, Math.round(level * 200))
    const isEnding = status === 'ending'

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium ${info.badgeClass}`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${info.dotClass}`} aria-hidden="true" />
            <span>{info.label}</span>
          </span>

          <button
            type="button"
            onClick={onHangup}
            disabled={isEnding}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-700 px-3.5 py-2 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 focus-visible:ring-offset-2"
          >
            <PhoneOff className="h-4 w-4" aria-hidden="true" />
            <span>Hang up</span>
          </button>
        </div>

        <div
          aria-hidden="true"
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
        >
          <div
            className="h-full rounded-full bg-teal-600 transition-[width] duration-75"
            style={{ width: `${meterPct}%` }}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-900">
        {isNdr ? 'Recovery call' : 'AI call'}
      </h3>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={selectId} className="block text-xs font-medium text-slate-700">
            Language
          </label>
          <select
            id={selectId}
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as 'hi' | 'en')}
            className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <option value="hi">Hindi</option>
            <option value="en">English</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onStart}
          disabled={!canCall}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
        >
          <PhoneCall className="h-4 w-4" aria-hidden="true" />
          <span>{isNdr ? 'Start recovery call' : 'Start AI call'}</span>
        </button>
      </div>

      {!canCall && (
        <p className="text-xs text-slate-700">
          Calls are available while an order awaits the customer or has a failed delivery.
        </p>
      )}

      <p className="flex items-center gap-1.5 text-xs text-slate-700">
        <Headphones className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
        <span>Use headphones to avoid echo. The microphone is only used during the call.</span>
      </p>
    </div>
  )
}
