// OWNER: B
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { ErrorNote } from '../components/ErrorNote'
import { Money } from '../components/Money'
import { RiskBadge } from '../components/RiskBadge'
import { SourceChip } from '../components/SourceChip'
import { StateBadge } from '../components/StateBadge'
import { api } from '../lib/api'
import { relTime } from '../lib/format'
import type { OrderState, RiskBand } from '../lib/types'
import { usePoll } from '../lib/usePoll'

const BAND_FILTERS: { value: '' | RiskBand; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'LOW', label: 'LOW' },
  { value: 'MEDIUM', label: 'MEDIUM' },
  { value: 'HIGH', label: 'HIGH' },
  { value: 'VERY_HIGH', label: 'VERY HIGH' },
]

const STATE_FILTERS: { value: '' | OrderState; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'AWAITING_CALL', label: 'Awaiting call' },
  { value: 'AWAITING_CONFIRMATION', label: 'Awaiting confirmation' },
  { value: 'HELD_FOR_REVIEW', label: 'Held' },
  { value: 'READY_TO_SHIP', label: 'Ready' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'NDR', label: 'NDR' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'RTO_INITIATED', label: 'RTO' },
]

/** Filterable orders table synced with URL query params and 2-second polling. */
export function Orders() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const band = searchParams.get('band') ?? ''
  const state = searchParams.get('state') ?? ''

  const fetchOrders = useCallback(
    () =>
      api.listOrders({
        band: band || undefined,
        state: state || undefined,
      }),
    [band, state],
  )
  const { data, error } = usePoll(fetchOrders, 2000, [band, state])

  const seenIdsRef = useRef<Set<string> | null>(null)
  const timersRef = useRef<number[]>([])
  const currentFilterKey = `${band}|${state}`
  const [highlightState, setHighlightState] = useState<{
    key: string
    ids: Set<string>
  }>(() => ({ key: '', ids: new Set() }))

  useEffect(() => {
    seenIdsRef.current = null
  }, [currentFilterKey])

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id)
      }
      timersRef.current = []
    }
  }, [])

  useEffect(() => {
    if (!data) return
    const currentIds = data.orders.map((o) => o.order_id)

    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(currentIds)
      return
    }

    const newlyAdded = currentIds.filter((id) => !seenIdsRef.current?.has(id))
    for (const id of currentIds) {
      seenIdsRef.current.add(id)
    }

    if (newlyAdded.length === 0) return

    setHighlightState((prev) => {
      const base = prev.key === currentFilterKey ? prev.ids : new Set<string>()
      const next = new Set(base)
      for (const id of newlyAdded) next.add(id)
      return { key: currentFilterKey, ids: next }
    })

    const activeKey = currentFilterKey
    const timerId = window.setTimeout(() => {
      setHighlightState((prev) => {
        if (prev.key !== activeKey) return prev
        const next = new Set(prev.ids)
        for (const id of newlyAdded) next.delete(id)
        return { key: activeKey, ids: next }
      })
    }, 2000)
    timersRef.current.push(timerId)
  }, [data, currentFilterKey])

  const setFilter = (key: 'band' | 'state', value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    setSearchParams(next)
  }

  const orders = data?.orders ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Orders
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Filter COD orders by risk band and fulfillment state
          </p>
        </div>
        <SourceChip source="system_observed" />
      </div>

      <section
        aria-label="Order filters"
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="flex items-start gap-2">
          <span className="w-16 shrink-0 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Risk
          </span>
          <div className="flex flex-1 flex-wrap gap-1.5" role="group" aria-label="Filter by risk band">
            {BAND_FILTERS.map((f) => {
              const pressed = band === f.value
              return (
                <button
                  key={f.label}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setFilter('band', f.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    pressed
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-start gap-2">
          <span className="w-16 shrink-0 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
            State
          </span>
          <div className="flex flex-1 flex-wrap gap-1.5" role="group" aria-label="Filter by order state">
            {STATE_FILTERS.map((f) => {
              const pressed = state === f.value
              return (
                <button
                  key={f.label}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setFilter('state', f.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    pressed
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {error && <ErrorNote error={error} />}

      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {data === null && !error ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading orders…
          </p>
        ) : data !== null && orders.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No orders yet. Use New order ▸ to create one." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Orders</caption>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <th scope="col" className="px-4 py-3">
                    Order
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Value
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Payment
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Risk
                  </th>
                  <th scope="col" className="px-4 py-3">
                    State
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Next action
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orders.map((order) => {
                  const isHighlighted =
                    highlightState.key === currentFilterKey &&
                    highlightState.ids.has(order.order_id)
                  const detailPath = `/orders/${order.order_id}`
                  return (
                    <tr
                      key={order.order_id}
                      tabIndex={0}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('a, button')) {
                          return
                        }
                        navigate(detailPath)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && e.target === e.currentTarget) {
                          navigate(detailPath)
                        }
                      }}
                      className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${
                        isHighlighted ? 'bg-teal-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3 align-top">
                        <Link
                          to={detailPath}
                          className="rounded-xs font-mono font-semibold text-teal-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        >
                          {order.order_id}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {order.merchant_order_id}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-slate-900">
                          {order.customer.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {order.address.city ?? '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top font-medium text-slate-900">
                        <Money value={order.order_value_inr} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-medium text-slate-900">
                          {order.payment.mode}
                        </div>
                        <div className="text-xs text-slate-500">
                          {order.payment.status}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <RiskBadge
                          band={order.risk?.band ?? null}
                          score={order.risk?.score}
                        />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StateBadge state={order.state} />
                      </td>
                      <td className="max-w-xs px-4 py-3 align-top text-slate-700">
                        {order.next_action ?? '—'}
                      </td>
                      <td className="px-4 py-3 align-top text-xs text-slate-600 tabular whitespace-nowrap">
                        {relTime(order.updated_at)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
