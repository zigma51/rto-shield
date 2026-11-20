// OWNER: B
import { Sparkles } from 'lucide-react'

/** Displays the actor that performed a timeline step with a tooltip explanation. */
export function ActorChip({ actor }: { actor: string }) {
  const isAi = actor.startsWith('gemini') || actor.startsWith('bigquery')
  const classes = isAi
    ? 'border-teal-200 bg-teal-50 text-teal-800'
    : 'border-slate-200 bg-slate-100 text-slate-700'

  return (
    <span
      title={`Step performed by ${actor}`}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs ${classes}`}
    >
      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{actor}</span>
    </span>
  )
}
