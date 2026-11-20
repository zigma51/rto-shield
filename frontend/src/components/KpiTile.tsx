// OWNER: B
import type { LucideIcon } from 'lucide-react'

/** Displays a single KPI metric tile with a tabular value inside a shared card strip. */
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
    <div className="p-5">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-600">
          {label}
        </span>
        {Icon && <Icon className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" />}
      </div>
      <div className="mt-2 text-3xl leading-none font-semibold text-ink tabular">
        {value}
      </div>
      {hint && <p className="mt-1.5 text-sm text-slate-600">{hint}</p>}
    </div>
  )
}
