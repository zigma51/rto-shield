// OWNER: B
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import type { NdrCaseStatus, NdrReason, Order } from '../lib/types'
import { ErrorNote } from './ErrorNote'
import { SourceChip } from './SourceChip'

const REASON_LABELS: Record<NdrReason, string> = {
  CUSTOMER_UNAVAILABLE: 'Customer unavailable',
  ADDRESS_NOT_FOUND: 'Address not found',
  CUSTOMER_REFUSED: 'Customer refused',
  PHONE_UNREACHABLE: 'Phone unreachable',
  COD_NOT_READY: 'COD cash not ready',
}

const STATUS_LABELS: Record<NdrCaseStatus, { text: string; classes: string }> = {
  OPEN: { text: 'Open', classes: 'border-amber-300 bg-amber-50 text-amber-900' },
  CUSTOMER_CONTACTED: { text: 'Customer contacted', classes: 'border-blue-200 bg-blue-50 text-blue-800' },
  DISPUTE_FILED: { text: 'Attempt disputed', classes: 'border-rose-200 bg-rose-50 text-rose-800' },
  REATTEMPT_REQUESTED: { text: 'Reattempt requested', classes: 'border-teal-200 bg-teal-50 text-teal-800' },
  EARLY_RTO_REQUESTED: { text: 'Early return requested', classes: 'border-purple-200 bg-purple-50 text-purple-800' },
  CLOSED: { text: 'Closed', classes: 'border-slate-200 bg-slate-100 text-slate-700' },
}

function formatSlotDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

/** Displays NDR cases in an accessible table with courier simulation actions. */
export function NdrTable({ orders, onRefresh }: { orders: Order[]; onRefresh: () => Promise<void> }) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState<Error | null>(null)

  async function runSim(orderId: string, status: 'OUT_FOR_DELIVERY' | 'NDR', label: string) {
    setBusyId(orderId)
    setActionError(null)
    setNotice('')
    try {
      await api.simCourier(orderId, status, status === 'NDR' ? 'CUSTOMER_UNAVAILABLE' : undefined)
      setNotice(`${orderId}: ${label}`)
      await onRefresh()
    } catch (e) {
      setActionError(e as Error)
    } finally {
      setBusyId(null)
    }
  }

  const btnCls = 'rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700'

  return (
    <div className="space-y-3">
      <div aria-live="polite" className="sr-only">{notice}</div>
      {notice && <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">{notice}</p>}
      {actionError && <ErrorNote error={actionError} />}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Failed delivery (NDR) cases</caption>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <th scope="col" className="px-4 py-3">Order</th>
              <th scope="col" className="px-4 py-3">Attempts</th>
              <th scope="col" className="px-4 py-3">Case status</th>
              <th scope="col" className="px-4 py-3">Customer statement</th>
              <th scope="col" className="px-4 py-3">Dispute / reattempt</th>
              <th scope="col" className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {orders.map((order) => {
              const ndr = order.ndr_case!
              const st = ndr.customer_statement
              const meta = STATUS_LABELS[ndr.status]
              const isBusy = busyId === order.order_id
              const canOfd = order.state === 'NDR'
              const canSecondNdr = order.state === 'OUT_FOR_DELIVERY'
              return (
                <tr key={order.order_id} className="align-top hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link to={`/orders/${order.order_id}`} className="font-mono font-semibold text-teal-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-xs">
                      {order.merchant_order_id}
                    </Link>
                    <div className="text-xs text-slate-500">{order.order_id}</div>
                    <div className="mt-0.5 text-sm font-medium text-slate-900">{order.customer.name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 tabular">{order.attempt_count}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {ndr.attempts.map((a) => (
                        <span key={a.courier_event_id} className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
                          #{a.attempt_no}: {REASON_LABELS[a.reason] ?? a.reason}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${meta.classes}`}>
                      {meta.text}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {st ? (
                      <div className="space-y-1">
                        <div>Courier visited: <span className="font-medium">{st.courier_visited}</span></div>
                        <div>Courier called: <span className="font-medium">{st.courier_called}</span></div>
                        {st.next_slot && <div>Next slot: <span className="font-medium">{st.next_slot}</span></div>}
                        <SourceChip source="customer_reported" />
                      </div>
                    ) : <span className="text-slate-500">No statement yet</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {ndr.dispute_id && (
                      <div className="mb-1">
                        <span className="font-mono font-medium text-slate-900">{ndr.dispute_id}</span>
                        <div className="text-rose-800">Attempt disputed / customer-reported</div>
                      </div>
                    )}
                    {ndr.reattempt_requested_for ? <div>{formatSlotDate(ndr.reattempt_requested_for)}</div> : !ndr.dispute_id && '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1.5">
                      <Link to={`/orders/${order.order_id}`} className="text-xs font-medium text-teal-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-xs">
                        Open order
                      </Link>
                      <button type="button" disabled={!canOfd || isBusy} title={canOfd ? undefined : 'Enabled when order state is NDR'} onClick={() => void runSim(order.order_id, 'OUT_FOR_DELIVERY', 'Simulated out for delivery')} className={btnCls}>
                        Simulate: out for delivery
                      </button>
                      {!canOfd && <span className="text-[11px] text-slate-500">Needs NDR state</span>}
                      <button type="button" disabled={!canSecondNdr || isBusy} title={canSecondNdr ? undefined : 'Enabled when order state is Out for delivery'} onClick={() => void runSim(order.order_id, 'NDR', 'Simulated 2nd NDR')} className={btnCls}>
                        Simulate 2nd NDR
                      </button>
                      {!canSecondNdr && <span className="text-[11px] text-slate-500">Needs Out for delivery</span>}
                      <Link to={`/orders/${order.order_id}`} title="Opens the order, where the AI call starts" className={`inline-block ${btnCls}`}>
                        Recovery call
                      </Link>
                      <span className="text-[11px] text-slate-600">Opens the order, where the AI call starts</span>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
