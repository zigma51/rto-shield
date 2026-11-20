// OWNER: B
import { useId, useState } from 'react'
import { pct } from '../lib/format'
import type { RiskAssessment, RiskChange } from '../lib/types'
import { EmptyState } from './EmptyState'
import { RiskBadge } from './RiskBadge'
import { RiskHistory } from './RiskHistory'

/** Displays the COD risk score, scoring method, weighted risk reasons, and live history. */
export function RiskCard({
  risk,
  history = [],
}: {
  risk: RiskAssessment | null
  history?: RiskChange[]
}) {
  const headingId = useId()
  const historyPanelId = useId()
  const [expanded, setExpanded] = useState(false)
  const [prevScore, setPrevScore] = useState<number | null>(risk?.score ?? null)
  const [scoreChanged, setScoreChanged] = useState(false)

  if (risk && prevScore !== null && risk.score !== prevScore) {
    setPrevScore(risk.score)
    setScoreChanged(true)
  } else if (risk && prevScore === null) {
    setPrevScore(risk.score)
  }

  if (!risk) {
    return (
      <section
        aria-labelledby={headingId}
        className="card p-5"
      >
        <h2 id={headingId} className="section-title">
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
  const hasMultipleHistory = history.length > 1
  const firstEntry = hasMultipleHistory ? history[0] : null
  const deltaPp =
    firstEntry !== null
      ? Math.round((risk.score - firstEntry.to_score) * 100)
      : 0
  const deltaSign =
    deltaPp > 0 ? `+${deltaPp}` : deltaPp < 0 ? `−${Math.abs(deltaPp)}` : '0'
  const deltaDirection =
    deltaPp < 0 ? 'lowers' : deltaPp > 0 ? 'raises' : 'unchanged'
  const deltaChipClass =
    deltaPp < 0
      ? 'border-teal-200 bg-teal-50 text-teal-800'
      : deltaPp > 0
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-100 text-slate-700'

  return (
    <section
      aria-labelledby={headingId}
      className="card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="section-title">
          Risk assessment
        </h2>
        <span className="text-[13px] text-slate-600">
          Method:{' '}
          {risk.method === 'rules_only' ? 'Rules only' : 'BigQuery ML + rules'}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span
          key={risk.score}
          className={`text-6xl font-semibold tabular leading-none text-ink rounded-lg px-1.5 py-0.5 -mx-1.5 ${
            scoreChanged ? 'motion-safe:animate-risk-flash' : ''
          }`}
        >
          {pct(risk.score)}
        </span>
        <span className="inline-flex origin-left scale-110">
          <RiskBadge band={risk.band} />
        </span>
      </div>

      {firstEntry !== null && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span className="tabular">
            Was {pct(firstEntry.to_score)} {firstEntry.to_band}
          </span>
          <span
            className={`tabular inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-semibold ${deltaChipClass}`}
          >
            {deltaSign} pp ({deltaDirection})
          </span>
        </div>
      )}

      <dl className="mt-3 flex gap-4 text-sm text-slate-700">
        {risk.ml_score !== null && (
          <div>
            <dt className="inline text-slate-600">ML score: </dt>
            <dd className="tabular inline font-semibold text-ink">
              {pct(risk.ml_score)}
            </dd>
          </div>
        )}
        <div>
          <dt className="inline text-slate-600">Rules score: </dt>
          <dd className="tabular inline font-semibold text-ink">
            {pct(risk.rules_score)}
          </dd>
        </div>
      </dl>

      <ol className="mt-4 space-y-3">
        {sortedReasons.map((reason) => {
          const pts = Math.round(reason.weight * 100)
          const signed =
            pts > 0 ? `+${pts}` : pts < 0 ? `−${Math.abs(pts)}` : '0'
          const barWidth = `${Math.min(100, Math.abs(reason.weight) * 250)}%`
          const isNegative = reason.weight < 0

          return (
            <li key={reason.code} className="text-[15px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-ink">{reason.label}</span>
                <span className="tabular shrink-0 font-semibold text-ink">
                  {signed} pp{isNegative ? ' · lowers risk' : ''}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className={`h-full rounded-full ${isNegative ? 'bg-neem' : 'bg-saffron'}`}
                  style={{ width: barWidth }}
                />
              </div>
            </li>
          )
        })}
      </ol>

      {hasMultipleHistory && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={historyPanelId}
            onClick={() => setExpanded((prev) => !prev)}
            className="btn-secondary inline-flex items-center gap-1.5 transition-colors duration-150"
          >
            Risk history ({history.length})
          </button>
          <div id={historyPanelId} hidden={!expanded}>
            {expanded && <RiskHistory history={history} />}
          </div>
        </div>
      )}

      <p className="mt-4 border-t border-slate-100 pt-2.5 text-[13px] text-slate-600">
        AI explains. Merchant policy decides. Score updates as verified signals
        arrive; policy decides what happens next.
      </p>
    </section>
  )
}
