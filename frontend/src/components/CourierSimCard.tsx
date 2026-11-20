// OWNER: B
import { useId, useState } from 'react'
import { api } from '../lib/api'
import type { CourierStatus, NdrReason, Order } from '../lib/types'
import { ErrorNote } from './ErrorNote'
import { SimulatedTag } from './SimulatedTag'

const NDR_REASONS: { value: NdrReason; label: string }[] = [
  { value: 'CUSTOMER_UNAVAILABLE', label: 'Customer unavailable' },
  { value: 'ADDRESS_NOT_FOUND', label: 'Address not found' },
  { value: 'CUSTOMER_REFUSED', label: 'Customer refused' },
  { value: 'PHONE_UNREACHABLE', label: 'Phone unreachable' },
  { value: 'COD_NOT_READY', label: 'COD cash not ready' },
]

const STATE_HINTS: Record<'SHIPPED' | 'OUT_FOR_DELIVERY' | 'NDR', string> = {
  SHIPPED: 'Simulates the courier scanning the parcel out for delivery. Nothing is sent to a real courier.',
  OUT_FOR_DELIVERY: 'Simulates what the courier would report after attempting delivery. Nothing is sent to a real courier.',
  NDR: 'Simulates the courier scheduling a reattempt or starting a return. Nothing is sent to a real courier.',
}

const PRIMARY_BTN =
  'btn-primary w-full text-left transition-colors duration-150 disabled:cursor-not-allowed'

const SECONDARY_BTN =
  'btn-secondary w-full text-left transition-colors duration-150 disabled:cursor-not-allowed'

/** Simulates courier status transitions for shipped, out-for-delivery, and NDR orders. */
export function CourierSimCard({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const headingId = useId()
  const reasonId = useId()
  const [reason, setReason] = useState<NdrReason>('CUSTOMER_UNAVAILABLE')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [simError, setSimError] = useState<Error | null>(null)

  if (order.state !== 'SHIPPED' && order.state !== 'OUT_FOR_DELIVERY' && order.state !== 'NDR') {
    return null
  }

  async function trigger(status: CourierStatus, label: string, ndrReason?: NdrReason) {
    setBusy(true)
    setNotice(null)
    setSimError(null)
    try {
      await api.simCourier(order.order_id, status, ndrReason)
      setNotice(`Courier event applied: ${label}`)
      onChanged()
    } catch (e) {
      setSimError(e as Error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby={headingId} className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="section-title">Courier simulator (demo)</h2>
        <SimulatedTag />
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {order.state === 'SHIPPED' && (
          <button type="button" disabled={busy} aria-busy={busy} onClick={() => void trigger('OUT_FOR_DELIVERY', 'Out for delivery')} className={PRIMARY_BTN}>
            Out for delivery
          </button>
        )}

        {order.state === 'OUT_FOR_DELIVERY' && (
          <>
            <div className="space-y-1">
              <label htmlFor={reasonId} className="block text-sm font-medium text-slate-700">Failure reason</label>
              <select
                id={reasonId}
                value={reason}
                disabled={busy}
                onChange={(e) => setReason(e.target.value as NdrReason)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-ink disabled:cursor-not-allowed disabled:opacity-60"
              >
                {NDR_REASONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => void trigger('NDR', 'Delivery failed (NDR)', reason)} className={PRIMARY_BTN}>
              Delivery failed (NDR)
            </button>
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => void trigger('DELIVERED', 'Delivered')} className={SECONDARY_BTN}>
              Delivered
            </button>
          </>
        )}

        {order.state === 'NDR' && (
          <>
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => void trigger('OUT_FOR_DELIVERY', 'Out for delivery (reattempt)')} className={PRIMARY_BTN}>
              Out for delivery (reattempt)
            </button>
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => void trigger('RTO_INITIATED', 'Return to origin')} className={SECONDARY_BTN}>
              Return to origin
            </button>
          </>
        )}
      </div>

      <p className="mt-3 text-[13px] text-slate-600">{STATE_HINTS[order.state]}</p>
      <div aria-live="polite" className="mt-2 text-[13px] font-medium text-neem">{notice}</div>
      {simError && <div className="mt-2"><ErrorNote error={simError} /></div>}
    </section>
  )
}
