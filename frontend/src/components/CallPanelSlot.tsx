// OWNER: B
import { useId } from 'react'
import type { Order } from '../lib/types'

/** Placeholder slot for the voice call and WhatsApp simulator panel. */
export function CallPanelSlot({ order }: { order: Order }) {
  const headingId = useId()
  const showCallBtn =
    (order.risk?.band === 'HIGH' || order.risk?.band === 'VERY_HIGH') &&
    order.state === 'AWAITING_CALL'

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <h2 id={headingId} className="text-base font-semibold text-slate-900">
        Customer contact
      </h2>
      <p className="mt-2 text-sm text-slate-700">
        Voice call and WhatsApp simulator are added in the next step.
      </p>
      {showCallBtn && (
        <button
          type="button"
          disabled
          className="mt-3 cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-500"
        >
          Call customer (coming next)
        </button>
      )}
      <a
        href={`/customer/${order.order_id}`}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
        Open customer chat (demo)
      </a>
    </section>
  )
}
