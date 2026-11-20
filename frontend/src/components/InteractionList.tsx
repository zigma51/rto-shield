// OWNER: B
import { useId } from 'react'
import { relTime } from '../lib/format'
import type { Channel, Interaction, Workflow } from '../lib/types'

const CHANNEL_LABELS: Partial<Record<Channel, string>> = {
  VOICE: 'Voice call',
  WHATSAPP_SIM: 'WhatsApp',
}

const WORKFLOW_LABELS: Record<Workflow, string> = {
  PRE_DISPATCH: 'Pre-dispatch',
  NDR_RECOVERY: 'NDR recovery',
}

/** Displays voice and WhatsApp conversation summaries and expandable transcripts. */
export function InteractionList({
  interactions,
}: {
  interactions: Interaction[]
}) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <h2 id={headingId} className="text-base font-semibold text-slate-900">
        Conversations
      </h2>
      {interactions.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No conversations yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {interactions.map((item) => (
            <li
              key={item.interaction_id}
              className="rounded-lg border border-slate-200 p-3.5 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-900">
                  {CHANNEL_LABELS[item.channel] ?? item.channel} ·{' '}
                  {WORKFLOW_LABELS[item.workflow]}
                </span>
                <time
                  dateTime={item.started_at}
                  className="tabular text-xs text-slate-600"
                >
                  {relTime(item.started_at)}
                </time>
              </div>
              {item.outcome && (
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Outcome: {item.outcome}
                </p>
              )}
              {item.summary && (
                <p className="mt-1 text-xs text-slate-700">{item.summary}</p>
              )}
              <details className="mt-2.5 text-xs">
                <summary className="cursor-pointer rounded-xs font-medium text-slate-700 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
                  Transcript ({item.transcript.length} lines)
                </summary>
                <div className="mt-2 space-y-1.5 rounded-md bg-slate-50 p-2.5">
                  {item.transcript.map((line, idx) => (
                    <div key={`${item.interaction_id}-${idx}`}>
                      <span className="font-semibold text-slate-800">
                        {line.role === 'agent' ? 'Agent:' : 'Customer:'}{' '}
                      </span>
                      <span className="text-slate-700">{line.text}</span>
                    </div>
                  ))}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
