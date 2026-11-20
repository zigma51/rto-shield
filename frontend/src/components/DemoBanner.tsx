// OWNER: B
import { ShieldAlert } from 'lucide-react'

export function DemoBanner() {
  return (
    <div
      role="note"
      className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800"
    >
      <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Demo environment · synthetic orders · simulated courier &amp; payment events</span>
    </div>
  )
}
