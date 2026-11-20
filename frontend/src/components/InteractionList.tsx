// OWNER: B
import { useId } from 'react'
import { outcomeLabel, relTime } from '../lib/format'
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
      className="card p-5"
    >
      <h2 id={headingId} className="section-title">
        Conversations
      </h2>
      {interactions.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No conversations yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {interactions.map((item) => (
            <li
              key={item.interaction_id}
              className="rounded-lg border border-slate-200 p-4 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink">
                  {CHANNEL_LABELS[item.channel] ?? item.channel} ·{' '}
                  {WORKFLOW_LABELS[item.workflow]}
                </span>
                <time
                  dateTime={item.started_at}
                  className="tabular text-[13px] text-slate-600"
                >
                  {relTime(item.started_at)}
                </time>
              </div>
              {item.outcome && (
                <p className="mt-1 text-sm font-medium text-slate-700">
                  Outcome: {outcomeLabel(item.outcome)}
                </p>
              )}
              {item.summary && (
                <p className="mt-1 text-sm text-slate-700">{item.summary}</p>
              )}
              <details className="mt-2.5 text-sm">
                <summary className="cursor-pointer rounded-lg font-medium text-slate-700 transition-colors duration-150 hover:text-ink">
                  Transcript ({item.transcript.length} lines)
                </summary>
                <div className="mt-2 space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
                  {item.transcript.map((line, idx) => (
                    <div key={`${item.interaction_id}-${idx}`}>
                      <span className="font-semibold text-ink">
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
