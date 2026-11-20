// OWNER: B
import type { OrderState } from '../lib/types'

function formatStateLabel(state: OrderState): string {
  if (state === 'NDR') return 'NDR'
  if (state === 'RTO_INITIATED') return 'RTO initiated'
  const spaced = state.toLowerCase().replaceAll('_', ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function getStateClasses(state: OrderState): string {
  switch (state) {
    case 'READY_TO_SHIP':
    case 'DELIVERED':
      return 'border-green-200 bg-green-50 text-green-700'
    case 'CANCELLED':
    case 'RTO_INITIATED':
      return 'border-red-200 bg-red-50 text-red-800'
    case 'NDR':
      return 'border-orange-200 bg-orange-50 text-orange-800'
    case 'HELD_FOR_REVIEW':
      return 'border-amber-200 bg-amber-50 text-amber-800'
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700'
  }
}

/** Displays the order lifecycle state as a colour-and-text pill. */
export function StateBadge({ state }: { state: OrderState }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ${getStateClasses(state)}`}
    >
      {formatStateLabel(state)}
    </span>
  )
}
