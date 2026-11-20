// OWNER: B
import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Package,
  Truck,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { EmptyState } from '../components/EmptyState'
import { ErrorNote } from '../components/ErrorNote'
import { KpiTile } from '../components/KpiTile'
import { RiskBadge } from '../components/RiskBadge'
import { SourceChip } from '../components/SourceChip'
import { StateBadge } from '../components/StateBadge'
import { api } from '../lib/api'
import type { OrderState, RiskBand } from '../lib/types'
import { usePoll } from '../lib/usePoll'

const ATTENTION_STATES = new Set<OrderState>([
  'AWAITING_CALL',
  'HELD_FOR_REVIEW',
  'NDR',
  'AWAITING_CONFIRMATION',
])

const BAND_SERIES: {
  key: RiskBand
  label: string
  color: string
}[] = [
  { key: 'LOW', label: 'LOW', color: '#15803d' },
  { key: 'MEDIUM', label: 'MEDIUM', color: '#b45309' },
  { key: 'HIGH', label: 'HIGH', color: '#c2410c' },
  { key: 'VERY_HIGH', label: 'VERY HIGH', color: '#b91c1c' },
]

/** Merchant overview dashboard showing live KPIs, risk mix, and orders needing attention. */
export function Overview() {
  const fetchOrders = useCallback(() => api.listOrders({ limit: 50 }), [])
  const { data: metrics, error: metricsError } = usePoll(
    api.metricsOverview,
    2000,
  )
  const { data: ordersData, error: ordersError } = usePoll(fetchOrders, 2000)

  const showDash = Boolean(metricsError) || metrics === null
  const bandMix = metrics?.band_mix ?? {}
  const bandCounts: Record<RiskBand, number> = {
    LOW: bandMix.LOW ?? 0,
    MEDIUM: bandMix.MEDIUM ?? 0,
    HIGH: bandMix.HIGH ?? 0,
    VERY_HIGH: bandMix.VERY_HIGH ?? 0,
  }
  const totalBands =
    bandCounts.LOW +
    bandCounts.MEDIUM +
    bandCounts.HIGH +
    bandCounts.VERY_HIGH

  const chartData = [
    {
      name: 'Orders',
      LOW: bandCounts.LOW,
      MEDIUM: bandCounts.MEDIUM,
      HIGH: bandCounts.HIGH,
      VERY_HIGH: bandCounts.VERY_HIGH,
    },
  ]

  const attentionOrders = (ordersData?.orders ?? [])
    .filter((o) => ATTENTION_STATES.has(o.state))
    .sort(
      (a, b) =>
        Date.parse(b.updated_at || b.created_at) -
        Date.parse(a.updated_at || a.created_at),
    )
    .slice(0, 8)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Live COD risk routing and recovery queue
          </p>
        </div>
        <SourceChip source="system_observed" />
      </div>

      {metricsError && <ErrorNote error={metricsError} />}

      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiTile
          label="COD orders"
          value={showDash ? '—' : metrics.cod_orders}
          icon={Package}
        />
        <KpiTile
          label="Awaiting action"
          value={showDash ? '—' : metrics.awaiting}
          icon={Clock}
        />
        <KpiTile
          label="Ready to ship"
          value={showDash ? '—' : metrics.ready}
          icon={CheckCircle2}
        />
        <KpiTile
          label="Prepaid conversions"
          value={showDash ? '—' : metrics.prepaid_conversions}
          icon={CreditCard}
        />
        <KpiTile
          label="Open NDR"
          value={showDash ? '—' : metrics.ndr_open}
          icon={Truck}
        />
      </section>

      <section
        aria-labelledby="risk-mix-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="risk-mix-heading" className="text-base font-semibold text-slate-900">
            Risk mix
          </h2>
          <SourceChip source="model_inferred" />
        </div>

        <div className="mt-4">
          {metricsError ? (
            <p className="text-sm text-slate-500">Risk mix unavailable.</p>
          ) : totalBands > 0 ? (
            <div className="h-12 w-full">
              <ResponsiveContainer
                width="100%"
                height={48}
                initialDimension={{ width: 600, height: 48 }}
              >
                <BarChart
                  layout="vertical"
                  data={chartData}
                  margin={{ top: 4, right: 4, bottom: 4, left: 4 }}
                >
                  <XAxis type="number" hide domain={[0, totalBands]} />
                  <YAxis type="category" dataKey="name" hide />
                  <Tooltip />
                  {BAND_SERIES.map(({ key, label, color }) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={label}
                      stackId="risk"
                      fill={color}
                      barSize={24}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div
              className="flex h-6 w-full items-center justify-center rounded-md bg-slate-100 text-xs text-slate-500"
              aria-label="No scored orders in risk mix"
            >
              No scored orders yet
            </div>
          )}

          <ul
            aria-label="Risk band counts"
            className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"
          >
            {BAND_SERIES.map(({ key, label, color }) => (
              <li key={key} className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-xs shrink-0"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-700">{label}</span>
                <span className="tabular font-semibold text-slate-900">
                  {showDash ? '—' : bandCounts[key]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        aria-labelledby="needs-attention-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="needs-attention-heading"
            className="text-base font-semibold text-slate-900"
          >
            Needs attention
          </h2>
          <SourceChip source="system_observed" />
        </div>

        <div className="mt-4">
          {ordersError && <ErrorNote error={ordersError} />}

          {!ordersError && ordersData === null && (
            <p className="py-6 text-center text-sm text-slate-500">
              Loading orders…
            </p>
          )}

          {ordersData !== null && attentionOrders.length === 0 && (
            <EmptyState title="Nothing needs attention right now." />
          )}

          {attentionOrders.length > 0 && (
            <ul className="divide-y divide-slate-200">
              {attentionOrders.map((order) => (
                <li
                  key={order.order_id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <span className="font-medium text-slate-900">
                      {order.customer.name}
                    </span>
                    <RiskBadge
                      band={order.risk?.band ?? null}
                      score={order.risk?.score}
                    />
                    <StateBadge state={order.state} />
                    <span className="truncate text-sm text-slate-600">
                      {order.next_action ?? 'Review order'}
                    </span>
                  </div>
                  <Link
                    to={`/orders/${order.order_id}`}
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
