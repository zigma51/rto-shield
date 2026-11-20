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

/** Responsive grid of simulated impact metric tiles with provenance labels. */
export function ImpactTiles({ items }: { items: ImpactItem[] }) {
  if (items.length === 0) {
    return <EmptyState title="No impact metrics available yet." />
  }

  return (
    <div className="card grid grid-cols-2 lg:grid-cols-3 divide-x divide-y divide-slate-200 overflow-hidden">
      {items.map((item) => {
        const isSimulated = item.label.startsWith('Simulated')
        const tagClasses = isSimulated
          ? 'border-dashed border-slate-300 bg-white text-slate-600'
          : 'border-slate-200 bg-slate-50 text-slate-700'

        return (
          <article
            key={item.id}
            className="p-5 flex flex-col justify-between gap-3"
          >
            <div>
              <h2 className="text-sm font-medium text-slate-600">{item.title}</h2>
              <div className="mt-2 text-3xl leading-none font-semibold text-ink tabular">
                {formatValue(item)}
              </div>
            </div>
            <div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] font-medium ${tagClasses}`}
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
