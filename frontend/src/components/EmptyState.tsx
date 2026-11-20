// OWNER: B
import type { ReactNode } from 'react'

/** Displays muted placeholder text when a list or section has no items. */
export function EmptyState({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-5 py-6 text-left">
      <p className="text-base font-medium text-ink">{title}</p>
      {children && <div className="mt-1.5 text-sm text-slate-600">{children}</div>}
    </div>
  )
}
