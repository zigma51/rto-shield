// OWNER: B
import { useId } from 'react'
import { relTime } from '../lib/format'
import type { Payment, PaymentMode, PaymentStatus } from '../lib/types'
import { Money } from './Money'

const STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Pending',
  LINK_SENT: 'Link sent',
  PAID: 'Paid',
  COD_APPROVED: 'COD approved',
  FAILED: 'Failed',
}

const MODE_LABELS: Record<PaymentMode, string> = {
  COD: 'COD',
  PREPAID: 'Prepaid',
  PARTIAL_COD: 'Partial COD',
}

/** Displays payment mode, status, amount, test payment link, and provider callback notice. */
export function PaymentCard({ payment }: { payment: Payment }) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <h2 id={headingId} className="text-base font-semibold text-slate-900">
        Payment
      </h2>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-600">Mode</dt>
          <dd className="font-medium text-slate-900">
            {MODE_LABELS[payment.mode]}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-600">Status</dt>
          <dd className="font-medium text-slate-900">
            {STATUS_LABELS[payment.status]}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-600">Amount</dt>
          <dd className="font-semibold text-slate-900">
            <Money value={payment.amount_inr} />
          </dd>
        </div>
        {payment.offer_id && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-600">Offer</dt>
            <dd className="font-mono text-xs text-slate-800">
              {payment.offer_id}
            </dd>
          </div>
        )}
        {payment.paid_at && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-600">Paid</dt>
            <dd className="text-slate-800">
              <time dateTime={payment.paid_at}>{relTime(payment.paid_at)}</time>
            </dd>
          </div>
        )}
      </dl>

      {payment.link_url && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="break-all font-mono text-slate-700">
            {payment.link_url}
          </p>
          <a
            href={payment.link_url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block rounded-xs font-medium text-teal-800 underline hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            Open test payment page
          </a>
        </div>
      )}

      {payment.status !== 'PAID' && (
        <p className="mt-3 text-xs text-slate-600">
          Payment is confirmed only by the payment provider callback.
        </p>
      )}
    </section>
  )
}
