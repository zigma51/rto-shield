// OWNER: B
import { useId, useState } from 'react'
import type { Order, OrderAction } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { ErrorNote } from './ErrorNote'

interface ActionDef {
  action: OrderAction
  label: string
  confirmTitle?: string
  confirmBody?: string
  disabledReason: (order: Order) => string | null
}

const PRE_DISPATCH = new Set(['RECEIVED', 'SCORED', 'AWAITING_CONFIRMATION', 'AWAITING_CALL', 'HELD_FOR_REVIEW', 'READY_TO_SHIP'])
const AWAITING = new Set(['AWAITING_CONFIRMATION', 'AWAITING_CALL'])
const TERMINAL_OR_HELD = new Set(['CANCELLED', 'DELIVERED', 'RTO_INITIATED', 'HELD_FOR_REVIEW'])

const ACTIONS: ActionDef[] = [
  {
    action: 'APPROVE_COD',
    label: 'Approve COD',
    disabledReason: (o) =>
      o.payment.mode !== 'COD' ? 'Only available for COD orders'
        : !(AWAITING.has(o.state) || o.state === 'HELD_FOR_REVIEW') ? 'Only when awaiting confirmation, call, or review' : null,
  },
  {
    action: 'HOLD',
    label: 'Hold for review',
    confirmTitle: 'Hold order for review?',
    confirmBody: 'This pauses fulfillment until a merchant reviewer approves or cancels the order.',
    disabledReason: (o) => (TERMINAL_OR_HELD.has(o.state) ? `Not available when order is ${o.state}` : null),
  },
  {
    action: 'CANCEL',
    label: 'Cancel order',
    confirmTitle: 'Cancel this order?',
    confirmBody: 'Cancelling stops fulfillment immediately and records a merchant override on the timeline.',
    disabledReason: (o) => (!PRE_DISPATCH.has(o.state) ? 'Cannot cancel after dispatch or completion' : null),
  },
  {
    action: 'DISPATCH',
    label: 'Dispatch (simulated)',
    disabledReason: (o) => (o.state !== 'READY_TO_SHIP' ? 'Order must be READY_TO_SHIP before dispatch' : null),
  },
  {
    action: 'FAST_FORWARD_NO_REPLY',
    label: 'Simulate "no reply" (demo)',
    disabledReason: (o) => (!AWAITING.has(o.state) ? 'Only when awaiting confirmation or call' : null),
  },
]

/** Renders merchant action buttons with state guards, confirmation modals, and live feedback. */
export function OrderActions({ order, busy, onAction }: {
  order: Order; busy: boolean; onAction: (a: OrderAction) => Promise<void>
}) {
  const headingId = useId()
  const [pending, setPending] = useState<ActionDef | null>(null)
  const [doneText, setDoneText] = useState<string | null>(null)
  const [actionErr, setActionErr] = useState<Error | null>(null)

  async function runAction(def: ActionDef) {
    setDoneText(null)
    setActionErr(null)
    try {
      await onAction(def.action)
      setDoneText(`Action done: ${def.label}`)
    } catch (e) {
      setActionErr(e as Error)
    }
  }

  const applicable = ACTIONS.filter((def) => def.disabledReason(order) === null)
  const stateWords = order.state.replaceAll('_', ' ').toLowerCase()

  return (
    <section aria-labelledby={headingId} className="card p-5">
      <h2 id={headingId} className="section-title">Merchant actions</h2>
      {applicable.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          No merchant actions are available while the order is {stateWords}.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {applicable.map((def) => {
            const btnClass = def.action === 'CANCEL'
              ? 'w-full rounded-lg border border-red-300 bg-white px-4 py-2.5 text-left text-[15px] font-medium text-red-800 transition-colors duration-150 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60'
              : 'btn-secondary w-full text-left transition-colors duration-150 disabled:cursor-not-allowed'
            return (
              <button
                key={def.action}
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => (def.confirmTitle ? setPending(def) : void runAction(def))}
                className={btnClass}
              >
                {def.label}
              </button>
            )
          })}
        </div>
      )}
      <div aria-live="polite" className="mt-3 text-[13px] font-medium text-neem">{doneText}</div>
      {actionErr && <div className="mt-2"><ErrorNote error={actionErr} /></div>}
      <ConfirmDialog
        open={pending !== null} title={pending?.confirmTitle ?? ''}
        body={pending?.confirmBody ?? ''} confirmLabel={pending?.label ?? 'Confirm'}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const def = pending; setPending(null); if (def) void runAction(def)
        }}
      />
    </section>
  )
}
