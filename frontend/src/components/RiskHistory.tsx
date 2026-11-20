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
    <ol
      aria-label="Risk change history"
      className="mt-4 ml-2 border-l-2 border-slate-200 pl-5 space-y-4"
    >
      {entries.map((entry, idx) => {
        const showFrom =
          entry.trigger !== 'ORDER_RECEIVED' &&
          entry.from_band !== null &&
          entry.from_score !== null

        return (
          <li
            key={`${entry.at}-${entry.trigger}-${idx}`}
            className="relative text-[15px]"
          >
            <span
              aria-hidden="true"
              className="absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-neem"
            />
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-ink">
                {entry.trigger_label}
              </span>
              <time
                dateTime={entry.at}
                className="tabular shrink-0 text-[13px] text-slate-600"
              >
                {relTime(entry.at)}
              </time>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-ink">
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
              <span className="text-[13px] text-slate-600">
                {entry.method === 'rules_only'
                  ? 'Rules only'
                  : 'BigQuery ML + rules'}
              </span>
            </div>

            {entry.reasons_added.length > 0 && (
              <div className="mt-2">
                <p className="text-[13px] font-medium text-slate-600">Added</p>
                <ul className="mt-1 space-y-1">
                  {entry.reasons_added.map((reason) => (
                    <li
                      key={`add-${reason.code}`}
                      className="flex items-baseline justify-between gap-2 text-ink"
                    >
                      <span>{reason.label}</span>
                      <span className="tabular shrink-0 font-medium text-ink">
                        {formatReasonWeight(reason)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {entry.reasons_removed.length > 0 && (
              <div className="mt-2">
                <p className="text-[13px] font-medium text-slate-600">Removed</p>
                <ul className="mt-1 space-y-1">
                  {entry.reasons_removed.map((reason) => (
                    <li
                      key={`rem-${reason.code}`}
                      className="flex items-baseline justify-between gap-2 text-slate-700"
                    >
                      <span>{reason.label}</span>
                      <span className="tabular shrink-0 font-medium text-ink">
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
