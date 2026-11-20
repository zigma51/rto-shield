// OWNER: B
import { useId } from 'react'
import { pct } from '../lib/format'
import type { RiskAssessment } from '../lib/types'
import { EmptyState } from './EmptyState'
import { RiskBadge } from './RiskBadge'

/** Displays the COD risk score, scoring method, and weighted risk reasons. */
export function RiskCard({ risk }: { risk: RiskAssessment | null }) {
  const headingId = useId()

  if (!risk) {
    return (
      <section
        aria-labelledby={headingId}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Risk assessment
        </h2>
        <div className="mt-3">
          <EmptyState title="Not scored yet" />
        </div>
      </section>
    )
  }

  const sortedReasons = [...risk.reasons].sort(
    (a, b) => Math.abs(b.weight) - Math.abs(a.weight),
  )

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Risk assessment
        </h2>
        <RiskBadge band={risk.band} />
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="tabular text-3xl font-bold text-slate-900">
          {pct(risk.score)}
        </span>
        <span className="text-xs text-slate-600">
          Method:{' '}
          {risk.method === 'rules_only' ? 'Rules only' : 'BigQuery ML + rules'}
        </span>
      </div>

      <dl className="mt-2 flex gap-4 text-xs text-slate-700">
        {risk.ml_score !== null && (
          <div>
            <dt className="inline text-slate-600">ML score: </dt>
            <dd className="tabular inline font-semibold">
              {pct(risk.ml_score)}
            </dd>
          </div>
        )}
        <div>
          <dt className="inline text-slate-600">Rules score: </dt>
          <dd className="tabular inline font-semibold">
            {pct(risk.rules_score)}
          </dd>
        </div>
      </dl>

      <ol className="mt-4 space-y-2.5">
        {sortedReasons.map((reason) => {
          const pts = Math.round(reason.weight * 100)
          const signed =
            pts > 0 ? `+${pts}` : pts < 0 ? `−${Math.abs(pts)}` : '0'
          const barWidth = `${Math.min(100, Math.abs(reason.weight) * 250)}%`
          const isNegative = reason.weight < 0

          return (
            <li key={reason.code} className="text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-slate-800">{reason.label}</span>
                <span className="tabular shrink-0 font-semibold text-slate-900">
                  {signed} pp{isNegative ? ' · lowers risk' : ''}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className={`h-full rounded-full ${isNegative ? 'bg-teal-600' : 'bg-amber-600'}`}
                  style={{ width: barWidth }}
                />
              </div>
            </li>
          )
        })}
      </ol>

      <p className="mt-4 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
        AI explains. Merchant policy decides.
      </p>
    </section>
  )
}
