// OWNER: B
import { useId } from 'react'
import { pct } from '../lib/format'
import type { Address, AddressStatus } from '../lib/types'

const MISSING_LABELS: Record<string, string> = {
  flat_house: 'Flat / house',
  building: 'Building',
  landmark: 'Landmark',
  pincode: 'Pincode',
}

const ISSUE_LABELS: Record<string, string> = {
  PINCODE_CITY_MISMATCH: "Pincode and city don't match",
  PINCODE_INVALID: 'Pincode looks invalid',
}

const STATUS_LABELS: Record<AddressStatus, string> = {
  INCOMPLETE: 'Incomplete',
  NEEDS_REVIEW: 'Needs review',
  VERIFIED: 'Verified',
  CORRECTED: 'Corrected',
}

/** Displays raw and structured delivery address, completeness meter, and validation chips. */
export function AddressCard({
  address,
  status,
}: {
  address: Address
  status: AddressStatus
}) {
  const headingId = useId()
  const scorePct = Math.round(address.completeness_score * 100)
  const fields: [string, string | null][] = [
    ['Flat / house', address.flat_house],
    ['Building', address.building],
    ['Street', address.street],
    ['Landmark', address.landmark],
    ['Locality', address.locality],
    ['City', address.city],
    ['State', address.state],
    ['Pincode', address.pincode],
  ]

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Address
        </h2>
        <span className="text-xs font-medium text-slate-700">
          {STATUS_LABELS[status]}
        </span>
      </div>

      <blockquote className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
        {address.raw}
      </blockquote>

      <div className="mt-3">
        <div className="flex items-center justify-between text-xs font-medium text-slate-700">
          <span>Completeness: {pct(address.completeness_score)}</span>
        </div>
        <progress
          value={scorePct}
          max={100}
          aria-valuenow={scorePct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Address completeness"
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
        />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {fields.map(([label, val]) => (
          <div key={label} className="contents">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-medium text-slate-900">{val ?? '—'}</dd>
          </div>
        ))}
      </dl>

      {(address.missing_fields.length > 0 || address.issues.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {address.missing_fields.map((f) => (
            <span
              key={`missing-${f}`}
              className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
            >
              Missing: {MISSING_LABELS[f] ?? f}
            </span>
          ))}
          {address.issues.map((issue) => (
            <span
              key={`issue-${issue}`}
              className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800"
            >
              {ISSUE_LABELS[issue] ?? issue}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
