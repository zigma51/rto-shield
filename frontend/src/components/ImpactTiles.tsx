// OWNER: B
import type { ImpactItem } from '../lib/types'
import { EmptyState } from './EmptyState'
import { Money } from './Money'

function formatValue(item: ImpactItem) {
  if (item.unit === '%') return `${item.value}%`
  if (item.unit === 'INR') return <Money value={item.value} />
  return item.unit
    ? `${item.value.toLocaleString('en-IN')} ${item.unit}`
    : item.value.toLocaleString('en-IN')
}

/** Responsive grid of simulated impact metric cards with provenance labels. */
export function ImpactTiles({ items }: { items: ImpactItem[] }) {
  if (items.length === 0) {
    return <EmptyState title="No impact metrics available yet." />
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const isSimulated = item.label.startsWith('Simulated')
        const tagClasses = isSimulated
          ? 'border-dashed border-slate-300 bg-white text-slate-600'
          : 'border-slate-200 bg-slate-50 text-slate-700'

        return (
          <article
            key={item.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col justify-between gap-3"
          >
            <div>
              <h2 className="text-sm font-medium text-slate-700">{item.title}</h2>
              <div className="mt-2 text-[32px] leading-none font-semibold tracking-tight text-slate-900 tabular">
                {formatValue(item)}
              </div>
            </div>
            <div>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${tagClasses}`}
              >
                {item.label}
              </span>
            </div>
          </article>
        )
      })}
    </div>
  )
}
