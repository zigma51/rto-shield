// OWNER: B
import { pct, relTime } from '../lib/format'
import type { RiskChange, RiskReason } from '../lib/types'
import { RiskBadge } from './RiskBadge'

function formatReasonWeight(reason: RiskReason): string {
  const pts = Math.round(reason.weight * 100)
  const signed = pts > 0 ? `+${pts}` : pts < 0 ? `−${Math.abs(pts)}` : '0'
  const direction = reason.weight < 0 ? 'lowers risk' : 'raises risk'
  return `${signed} pp · ${direction}`
}

/** Displays an order's chronological risk change history (newest first). */
export function RiskHistory({ history }: { history: RiskChange[] }) {
  const entries = [...history].reverse()

  return (
    <ol aria-label="Risk change history" className="mt-3 space-y-2.5">
      {entries.map((entry, idx) => {
        const showFrom =
          entry.trigger !== 'ORDER_RECEIVED' &&
          entry.from_band !== null &&
          entry.from_score !== null

        return (
          <li
            key={`${entry.at}-${entry.trigger}-${idx}`}
            className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {entry.trigger_label}
              </span>
              <time
                dateTime={entry.at}
                className="tabular shrink-0 text-slate-600"
              >
                {relTime(entry.at)}
              </time>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-slate-800">
                {showFrom && (
                  <>
                    <RiskBadge band={entry.from_band} />
                    <span className="tabular font-medium">
                      {pct(entry.from_score!)}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span className="sr-only">to</span>
                  </>
                )}
                <RiskBadge band={entry.to_band} />
                <span className="tabular font-semibold">
                  {pct(entry.to_score)}
                </span>
              </div>
              <span className="text-slate-600">
                {entry.method === 'rules_only'
                  ? 'Rules only'
                  : 'BigQuery ML + rules'}
              </span>
            </div>

            {entry.reasons_added.length > 0 && (
              <div className="mt-2">
                <p className="font-medium text-slate-700">Added</p>
                <ul className="mt-1 space-y-1">
                  {entry.reasons_added.map((reason) => (
                    <li
                      key={`add-${reason.code}`}
                      className="flex items-baseline justify-between gap-2 text-slate-800"
                    >
                      <span>{reason.label}</span>
                      <span className="tabular shrink-0 font-medium text-slate-900">
                        {formatReasonWeight(reason)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {entry.reasons_removed.length > 0 && (
              <div className="mt-2">
                <p className="font-medium text-slate-700">Removed</p>
                <ul className="mt-1 space-y-1">
                  {entry.reasons_removed.map((reason) => (
                    <li
                      key={`rem-${reason.code}`}
                      className="flex items-baseline justify-between gap-2 text-slate-700"
                    >
                      <span>{reason.label}</span>
                      <span className="tabular shrink-0 font-medium text-slate-800">
                        {formatReasonWeight(reason)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
