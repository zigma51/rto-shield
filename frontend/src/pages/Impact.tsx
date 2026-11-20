// OWNER: B
import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorNote } from '../components/ErrorNote'
import { ImpactTiles } from '../components/ImpactTiles'
import { api } from '../lib/api'
import type { ImpactMetrics } from '../lib/types'

interface TopFeature {
  name: string
  importance: number
}

function parseTopFeatures(raw: unknown): TopFeature[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is TopFeature =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as TopFeature).name === 'string' &&
      typeof (item as TopFeature).importance === 'number',
  )
}

function ModelCard({ model }: { model: Record<string, unknown> }) {
  const modelType = typeof model.type === 'string' ? model.type : 'Unknown'
  const auc = typeof model.auc === 'number' ? model.auc.toFixed(2) : null
  const features = parseTopFeatures(model.top_features)
  const maxImp = Math.max(0.01, ...features.map((f) => f.importance))

  return (
    <section aria-labelledby="model-card-heading" className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="model-card-heading" className="section-title">
          BigQuery ML holdout (synthetic data)
        </h2>
        <span className="rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-0.5 text-[13px] font-medium text-slate-600">
          {modelType}
        </span>
      </div>
      {auc && (
        <p className="text-sm text-slate-700">
          Holdout ROC AUC: <span className="font-semibold text-ink tabular">{auc}</span>
        </p>
      )}
      {features.length > 0 && (
        <ul className="space-y-3">
          {features.map((f) => (
            <li key={f.name} className="text-[15px]">
              <div className="flex justify-between gap-2 text-ink">
                <span>{f.name}</span>
                <span className="font-semibold tabular">{(f.importance * 100).toFixed(1)}%</span>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-neem" style={{ width: `${Math.min(100, (f.importance / maxImp) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Simulated impact metrics page with optional return-rate comparison chart and BQML model card. */
export function Impact() {
  const [data, setData] = useState<ImpactMetrics | null>(null)
  const [error, setError] = useState<Error | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    api.getImpact().then(
      (res) => { if (!ignore) { setData(res); setError(null) } },
      (e: unknown) => { if (!ignore) setError(e as Error) },
    )
    return () => { ignore = true }
  }, [reloadKey])

  const load = useCallback(() => {
    setError(null)
    setReloadKey((k) => k + 1)
  }, [])

  const items = data?.items ?? []
  const baseline = items.find((i) => i.id === 'baseline_rto_rate')
  const shield = items.find((i) => i.id === 'shield_rto_rate')
  const chartData = baseline && shield
    ? [
        { name: 'Without RTO Shield', rate: baseline.value, fill: '#94a3b8' },
        { name: 'With RTO Shield', rate: shield.value, fill: '#0f766e' },
      ]
    : null

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="page-title">
          Impact (simulated)
        </h1>
        <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {data?.label || 'Assumptions, not measured results. Pilots with merchants will measure this for real.'}
        </div>
      </header>

      {error ? (
        <div className="space-y-3">
          <ErrorNote error={error} />
          <button
            type="button"
            onClick={() => void load()}
            className="btn-secondary transition-colors duration-150"
          >
            Retry
          </button>
        </div>
      ) : data === null ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading simulated impact metrics</span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-28 rounded-xl bg-slate-200" />
            <div className="h-28 rounded-xl bg-slate-200" />
            <div className="h-28 rounded-xl bg-slate-200" />
          </div>
        </div>
      ) : (
        <>
          <section aria-label="Simulated impact metrics">
            <ImpactTiles items={items} />
          </section>

          {chartData && baseline && shield && (
            <section aria-labelledby="rto-chart-heading" className="card p-5 space-y-4">
              <h2 id="rto-chart-heading" className="section-title">
                Return rate: without vs with RTO Shield
              </h2>
              <div
                role="img"
                aria-label={`Return rate: without RTO Shield ${baseline.value}%, with RTO Shield ${shield.value}%`}
                className="h-56 w-full"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 13, fill: '#334155' }} />
                    <YAxis unit="%" tick={{ fontSize: 13, fill: '#334155' }} />
                    <Tooltip
                      formatter={(val) => [`${val}%`, 'Return rate']}
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                        fontSize: '13px',
                      }}
                    />
                    <Bar dataKey="rate" radius={[6, 6, 0, 0]} maxBarSize={72} isAnimationActive={false}>
                      {chartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {data.model && <ModelCard model={data.model} />}
        </>
      )}
    </div>
  )
}
