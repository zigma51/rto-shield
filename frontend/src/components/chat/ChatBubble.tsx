// OWNER: B
import { ExternalLink } from 'lucide-react'
import { splitLinks } from '../../lib/chat'
import type { TranscriptLine } from '../../lib/types'

interface ChatBubbleProps {
  line: TranscriptLine
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
}

/** Renders a single agent or customer chat bubble with safe payment link buttons. */
export function ChatBubble({ line }: ChatBubbleProps) {
  const isCustomer = line.role === 'customer'
  const parts = splitLinks(line.text)
  const timeLabel = formatTime(line.ts)

  return (
    <div className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
          isCustomer
            ? 'rounded-br-sm bg-teal-700 text-white'
            : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
        }`}
      >
        <div className="space-y-2 whitespace-pre-wrap break-words">
          {parts.map((part, idx) =>
            part.kind === 'pay' ? (
              <a
                key={`${part.value}-${idx}`}
                href={part.value}
                target="_blank"
                rel="noreferrer"
                className={`mt-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                  isCustomer
                    ? 'bg-white text-teal-800 hover:bg-teal-50 focus-visible:ring-white'
                    : 'bg-teal-700 text-white hover:bg-teal-800 focus-visible:ring-teal-700'
                }`}
              >
                <span>Pay now (test payment page)</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span key={idx}>{part.value}</span>
            ),
          )}
        </div>
        <div
          className={`mt-1 flex items-center gap-1.5 text-[11px] ${
            isCustomer ? 'justify-end text-teal-100' : 'justify-start text-slate-500'
          }`}
        >
          {timeLabel && <time dateTime={line.ts}>{timeLabel}</time>}
          {isCustomer && <span>Sent</span>}
        </div>
      </div>
    </div>
  )
}
