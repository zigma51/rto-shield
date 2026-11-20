// OWNER: B
import {
  Cpu,
  CreditCard,
  LayoutDashboard,
  MessageCircle,
  Phone,
  Truck,
} from 'lucide-react'
import { useId } from 'react'
import { relTime } from '../lib/format'
import type { Channel, TimelineEvent } from '../lib/types'
import { ActorChip } from './ActorChip'
import { EmptyState } from './EmptyState'
import { SimulatedTag } from './SimulatedTag'
import { SourceChip } from './SourceChip'

const CHANNEL_ICON: Record<Channel, typeof Cpu> = {
  SYSTEM: Cpu,
  WHATSAPP_SIM: MessageCircle,
  VOICE: Phone,
  DASHBOARD: LayoutDashboard,
  COURIER: Truck,
  PAYMENT: CreditCard,
}

function formatDetailValue(val: unknown): string {
  if (typeof val === 'object' && val !== null) return JSON.stringify(val)
  return String(val)
}

/** Displays the chronological order timeline with source, actor, and policy-block indicators. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
    >
      <h2 id={headingId} className="text-base font-semibold text-slate-900">
        Timeline
      </h2>
      {events.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="No timeline events yet" />
        </div>
      ) : (
        <ol aria-label="Order timeline" className="mt-4 space-y-3">
          {events.map((ev) => {
            const Icon = CHANNEL_ICON[ev.channel]
            const isBlocked = ev.type === 'POLICY_BLOCKED'
            const detailEntries = Object.entries(ev.detail ?? {})

            return (
              <li
                key={ev.event_id}
                className={`rounded-lg border border-slate-200 p-3.5 ${
                  isBlocked ? 'bg-amber-50/40 ring-1 ring-amber-300' : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {isBlocked && (
                          <span className="mr-1.5 font-semibold text-amber-800">
                            Blocked by policy:
                          </span>
                        )}
                        {ev.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <SourceChip source={ev.source} />
                        <ActorChip actor={ev.actor} />
                        {ev.simulated && <SimulatedTag />}
                      </div>
                    </div>
                  </div>
                  <time
                    dateTime={ev.ts}
                    className="tabular shrink-0 text-xs text-slate-600"
                  >
                    {relTime(ev.ts)}
                  </time>
                </div>

                {detailEntries.length > 0 && (
                  <details className="mt-2.5 text-xs">
                    <summary className="cursor-pointer font-medium text-slate-700 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-xs">
                      Details
                    </summary>
                    <dl className="mt-2 grid grid-cols-1 gap-1 rounded-md bg-slate-50 p-2.5 sm:grid-cols-2">
                      {detailEntries.map(([k, v]) => (
                        <div key={k} className="flex gap-1.5">
                          <dt className="font-mono text-slate-600">{k}:</dt>
                          <dd className="break-all text-slate-900">
                            {formatDetailValue(v)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
