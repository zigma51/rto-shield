// OWNER: B
import type { Source } from '../lib/types'

const SOURCE_META: Record<Source, { label: string; classes: string }> = {
  system_observed: {
    label: 'System',
    classes: 'border-slate-200 bg-slate-100 text-slate-700',
  },
  customer_reported: {
    label: 'Customer-reported',
    classes: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  courier_reported: {
    label: 'Courier-reported',
    classes: 'border-purple-200 bg-purple-50 text-purple-800',
  },
  merchant_action: {
    label: 'Merchant',
    classes: 'border-slate-300 bg-slate-50 text-slate-700',
  },
  model_inferred: {
    label: 'AI-inferred',
    classes: 'border-teal-200 bg-teal-50 text-teal-800',
  },
}

/** Displays the provenance source of an event or card metric. */
export function SourceChip({ source }: { source: Source }) {
  const { label, classes } = SOURCE_META[source]
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${classes}`}
    >
      {label}
    </span>
  )
}
