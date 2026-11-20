// OWNER: B
import { Shield, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import type { RiskBand } from '../lib/types'

const BAND_STYLES: Record<
  RiskBand,
  { label: string; classes: string; Icon: typeof ShieldCheck }
> = {
  LOW: {
    label: 'LOW',
    classes: 'bg-green-50 text-green-700 border-green-200',
    Icon: ShieldCheck,
  },
  MEDIUM: {
    label: 'MEDIUM',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Shield,
  },
  HIGH: {
    label: 'HIGH',
    classes: 'bg-orange-50 text-orange-800 border-orange-200',
    Icon: ShieldAlert,
  },
  VERY_HIGH: {
    label: 'VERY HIGH',
    classes: 'bg-red-50 text-red-800 border-red-200',
    Icon: ShieldX,
  },
}

/** Displays a risk band pill with icon, text label, and optional tabular score. */
export function RiskBadge({
  band,
  score,
}: {
  band: RiskBand | null
  score?: number
}) {
  if (band === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap text-slate-700">
        <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Not scored</span>
      </span>
    )
  }

  const { label, classes, Icon } = BAND_STYLES[band]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {score !== undefined && (
        <span className="tabular font-semibold">{score.toFixed(2)}</span>
      )}
    </span>
  )
}
