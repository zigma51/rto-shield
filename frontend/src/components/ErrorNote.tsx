// OWNER: B
import { AlertTriangle } from 'lucide-react'

/** Displays a non-crashing amber status note when an API request fails. */
export function ErrorNote({ error }: { error: Error }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="text-base font-medium">Couldn&apos;t load: <span className="text-sm font-normal">{error.message}</span></span>
    </div>
  )
}
