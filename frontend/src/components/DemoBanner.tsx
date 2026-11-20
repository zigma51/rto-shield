// OWNER: B
import { ShieldAlert } from 'lucide-react'

export function DemoBanner() {
  return (
    <div
      role="note"
      className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-1.5 text-xs font-medium text-amber-800"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Demo environment · synthetic orders · simulated courier &amp; payment events</span>
    </div>
  )
}
