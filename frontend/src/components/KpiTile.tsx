// OWNER: B
import type { LucideIcon } from 'lucide-react'

/** Displays a single KPI metric card with a 32px tabular value. */
export function KpiTile({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string | number
  hint?: string
  icon?: LucideIcon
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-600">
          {label}
        </span>
        {Icon && <Icon className="h-4 w-4 text-teal-700" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-[32px] leading-none font-semibold tracking-tight text-slate-900 tabular">
        {value}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-600">{hint}</p>}
    </div>
  )
}
