// OWNER: B
import type { ReactNode } from 'react'

/** Displays centered muted placeholder text when a list or section has no items. */
export function EmptyState({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-6 py-10 text-center">
      <p className="text-sm font-medium text-slate-600">{title}</p>
      {children && <div className="mt-2 text-xs text-slate-500">{children}</div>}
    </div>
  )
}
