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
      className="card p-5"
    >
      <h2 id={headingId} className="section-title">
        Timeline
      </h2>
      {events.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="No timeline events yet" />
        </div>
      ) : (
        <ol
          aria-label="Order timeline"
          className="mt-4 ml-2 border-l-2 border-slate-200 pl-5 space-y-4"
        >
          {events.map((ev) => {
            const Icon = CHANNEL_ICON[ev.channel]
            const isBlocked = ev.type === 'POLICY_BLOCKED'
            const detailEntries = Object.entries(ev.detail ?? {})

            return (
              <li
                key={ev.event_id}
                className={`relative rounded-xl border border-slate-200 p-4 ${
                  isBlocked ? 'bg-amber-50/40 ring-1 ring-amber-300' : 'bg-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute -left-[27px] top-5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                    isBlocked ? 'bg-saffron' : 'bg-neem'
                  }`}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Icon
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[15px] font-medium text-ink">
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
                    className="tabular shrink-0 text-[13px] text-slate-600"
                  >
                    {relTime(ev.ts)}
                  </time>
                </div>

                {detailEntries.length > 0 && (
                  <details className="mt-2.5 text-[13px]">
                    <summary className="cursor-pointer font-medium text-slate-700 transition-colors duration-150 hover:text-ink rounded-lg">
                      Details
                    </summary>
                    <dl className="mt-2 grid grid-cols-1 gap-1 rounded-lg bg-slate-50 p-2.5 sm:grid-cols-2">
                      {detailEntries.map(([k, v]) => (
                        <div key={k} className="flex gap-1.5">
                          <dt className="font-mono text-slate-600">{k}:</dt>
                          <dd className="break-all text-ink">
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
