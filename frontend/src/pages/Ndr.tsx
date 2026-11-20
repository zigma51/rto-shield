// OWNER: B
import { useCallback } from 'react'
import { EmptyState } from '../components/EmptyState'
import { ErrorNote } from '../components/ErrorNote'
import { NdrTable } from '../components/NdrTable'
import { api } from '../lib/api'
import { usePoll } from '../lib/usePoll'

/** Failed deliveries (NDR) queue showing active and historical NDR cases. */
export function Ndr() {
  const fetchOrders = useCallback(() => api.listOrders({ limit: 200 }), [])
  const { data, error, refresh } = usePoll(fetchOrders, 2000)

  const ndrOrders = (data?.orders ?? [])
    .filter((o) => o.ndr_case !== null)
    .sort((a, b) => {
      const aClosed = a.ndr_case!.status === 'CLOSED' ? 1 : 0
      const bClosed = b.ndr_case!.status === 'CLOSED' ? 1 : 0
      if (aClosed !== bClosed) return aClosed - bClosed
      return Date.parse(b.updated_at) - Date.parse(a.updated_at)
    })

  const counts = {
    open: ndrOrders.filter((o) => o.ndr_case!.status === 'OPEN').length,
    disputed: ndrOrders.filter((o) => o.ndr_case!.status === 'DISPUTE_FILED').length,
    reattempt: ndrOrders.filter((o) => o.ndr_case!.status === 'REATTEMPT_REQUESTED').length,
    earlyRto: ndrOrders.filter((o) => o.ndr_case!.status === 'EARLY_RTO_REQUESTED').length,
  }

  const summaryChips = [
    { label: 'Open', count: counts.open },
    { label: 'Disputed', count: counts.disputed },
    { label: 'Reattempt booked', count: counts.reattempt },
    { label: 'Early return', count: counts.earlyRto },
  ]

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Failed deliveries (NDR)
        </h1>
        <p className="text-sm text-slate-600">
          Customer statements are reported by the customer, not proof.
        </p>
        <div className="flex flex-wrap gap-2 pt-1" aria-label="NDR case summary">
          {summaryChips.map((c) => (
            <span
              key={c.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
            >
              <span>{c.label}:</span>
              <span className="font-semibold text-slate-900 tabular">{c.count}</span>
            </span>
          ))}
        </div>
      </header>

      {error && <ErrorNote error={error} />}

      <section aria-label="NDR cases">
        {data === null && !error ? (
          <div role="status" className="space-y-3">
            <span className="sr-only">Loading NDR cases</span>
            <div className="h-48 animate-pulse rounded-xl bg-slate-200" />
          </div>
        ) : data !== null && ndrOrders.length === 0 ? (
          <EmptyState title="No failed deliveries yet. Open an order that is out for delivery and use the courier simulator to create one." />
        ) : (
          <NdrTable orders={ndrOrders} onRefresh={refresh} />
        )}
      </section>
    </div>
  )
}
