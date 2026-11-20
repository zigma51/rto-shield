// OWNER: B
import { AlertTriangle } from 'lucide-react'

/** Displays a non-crashing amber status note when an API request fails. */
export function ErrorNote({ error }: { error: Error }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Couldn&apos;t load: {error.message}</span>
    </div>
  )
}
