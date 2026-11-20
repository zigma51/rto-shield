// OWNER: B
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { CallLine, ToolLogItem } from './useLiveCall'

const TOOL_LABELS: Record<string, string> = {
  confirm_intent: 'Intent recorded',
  update_address: 'Address saved',
  send_prepaid_offer: 'Payment link sent',
  keep_cod: 'COD preferred',
  record_ndr_statement: 'Customer statement recorded',
  request_reattempt: 'Reattempt requested',
  request_human_handoff: 'Handed to a person',
  record_delivery_availability: 'Delivery slot saved',
  end_call: 'Call ended',
}

interface LiveTranscriptProps {
  lines: CallLine[]
  tools: ToolLogItem[]
}

/** Displays the live voice transcript log and compact list of backend actions taken. */
export function LiveTranscript({ lines, tools }: LiveTranscriptProps) {
  const endRef = useRef<HTMLDivElement | null>(null)
  const lastLineText = lines[lines.length - 1]?.text ?? ''

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [lines.length, lastLineText])

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          Live transcript
        </h3>
        <div
          role="log"
          aria-live="polite"
          aria-label="Live call transcript"
          className="mt-2 max-h-60 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
        >
          {lines.length === 0 ? (
            <p className="text-slate-600">Waiting for speech…</p>
          ) : (
            <ul className="space-y-2">
              {lines.map((line) => (
                <li
                  key={line.id}
                  className={
                    line.role === 'agent'
                      ? 'rounded-lg bg-teal-50 px-3 py-2 text-slate-900'
                      : 'rounded-lg bg-white px-3 py-2 text-slate-900 ring-1 ring-slate-200'
                  }
                >
                  <span
                    className={
                      line.role === 'agent'
                        ? 'mr-1.5 font-semibold text-teal-900'
                        : 'mr-1.5 font-semibold text-slate-800'
                    }
                  >
                    {line.role === 'agent' ? 'Agent:' : 'Customer:'}
                  </span>
                  <span className="whitespace-pre-wrap">{line.text}</span>
                </li>
              ))}
            </ul>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {tools.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Actions taken
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {tools.map((item) => {
              const label = TOOL_LABELS[item.name] ?? item.name
              if (item.blocked) {
                return (
                  <li
                    key={item.id}
                    className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-950"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">Blocked by policy:</span> {item.message}
                    </span>
                  </li>
                )
              }
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                >
                  {item.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  )}
                  <span>
                    <span className="font-medium">{label}</span>
                    {!item.ok && item.message ? ` — ${item.message}` : ''}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
