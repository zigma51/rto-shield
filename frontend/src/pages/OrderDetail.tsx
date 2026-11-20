// OWNER: B
import { ArrowLeft } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AddressCard } from '../components/AddressCard'
import { CallPanelSlot } from '../components/CallPanelSlot'
import { CourierSimCard } from '../components/CourierSimCard'
import { ErrorNote } from '../components/ErrorNote'
import { InteractionList } from '../components/InteractionList'
import { Money } from '../components/Money'
import { OrderActions } from '../components/OrderActions'
import { PaymentCard } from '../components/PaymentCard'
import { RiskBadge } from '../components/RiskBadge'
import { RiskCard } from '../components/RiskCard'
import { SimulatedTag } from '../components/SimulatedTag'
import { StateBadge } from '../components/StateBadge'
import { Timeline } from '../components/Timeline'
import { api } from '../lib/api'
import type { OrderAction } from '../lib/types'
import { usePoll } from '../lib/usePoll'

const LANG_LABELS: Record<string, string> = {
  hi: 'Hindi',
  en: 'English',
  mr: 'Marathi',
}

/** Order detail page with customer info, risk, address, actions, and live timeline. */
export function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const customerHeadingId = useId()
  const fetchOrder = useCallback(() => api.getOrder(id!), [id])
  const { data, error, refresh } = usePoll(fetchOrder, 2000, [id])
  const [busy, setBusy] = useState(false)
  const [, setActionError] = useState<Error | null>(null)

  if (data === null && error === null) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading order</span>
        <div className="h-16 rounded-xl bg-slate-200" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-64 rounded-xl bg-slate-200" />
          <div className="h-64 rounded-xl bg-slate-200 lg:col-span-2" />
        </div>
      </div>
    )
  }

  if (data === null && error !== null) {
    return (
      <div className="space-y-4">
        <ErrorNote error={error} />
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-neem transition-colors duration-150 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>
      </div>
    )
  }

  const { order, events, interactions } = data!

  async function handleAction(action: OrderAction) {
    setBusy(true)
    setActionError(null)
    try {
      await api.orderAction(order.order_id, action)
    } catch (e) {
      setActionError(e as Error)
      throw e
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-slate-200 pb-4">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-neem transition-colors duration-150 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="page-title tabular">
            Order {order.merchant_order_id}{' '}
            <span className="font-mono text-sm font-normal text-slate-600 tabular">
              {order.order_id}
            </span>
          </h1>
          <StateBadge state={order.state} />
          <RiskBadge band={order.risk?.band ?? null} score={order.risk?.score} />
          {order.simulated && <SimulatedTag />}
        </div>
        {order.next_action && (
          <p className="text-sm text-slate-700">
            <span className="font-medium text-ink">Next action:</span> {order.next_action}
          </p>
        )}
      </header>

      {error && <ErrorNote error={error} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <section
            aria-labelledby={customerHeadingId}
            className="card p-5"
          >
            <h2 id={customerHeadingId} className="section-title">
              Customer &amp; items
            </h2>
            <div className="mt-3 space-y-1 text-sm">
              <p className="text-[15px] font-medium text-ink">{order.customer.name}</p>
              <p className="font-mono text-[13px] text-slate-700 tabular">{order.customer.phone}</p>
              <p className="text-[13px] text-slate-700">
                Language:{' '}
                {LANG_LABELS[order.customer.preferred_language] ??
                  order.customer.preferred_language}
              </p>
              <p className="text-[13px] text-slate-700 tabular">
                Previous orders: {order.customer.prior_orders} · Returned:{' '}
                {order.customer.prior_rto}
              </p>
            </div>
            <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2 text-[15px]">
              {order.items.map((item) => (
                <li key={item.sku} className="flex justify-between gap-2 py-2">
                  <span className="text-ink tabular">
                    {item.qty} × {item.name}
                  </span>
                  <span className="font-medium text-ink tabular">
                    <Money value={item.price_inr} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2.5 text-[15px] font-semibold text-ink tabular">
              <span>Order total</span>
              <Money value={order.order_value_inr} />
            </div>
          </section>

          <PaymentCard payment={order.payment} />
          <AddressCard address={order.address} status={order.address_status} />
          <RiskCard risk={order.risk} history={order.risk_history} />
          <OrderActions order={order} busy={busy} onAction={handleAction} />
          <CourierSimCard order={order} onChanged={refresh} />
        </div>

        <div className="space-y-6 lg:col-span-2">
          <CallPanelSlot order={order} />
          <Timeline events={events} />
          <InteractionList interactions={interactions} />
        </div>
      </div>
    </div>
  )
}
