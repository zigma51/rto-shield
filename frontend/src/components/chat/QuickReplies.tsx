// OWNER: B

interface QuickRepliesProps {
  replies: string[]
  disabled: boolean
  onSelect: (text: string) => void
}

/** Renders a horizontal wrap of quick-reply buttons above the chat composer. */
export function QuickReplies({ replies, disabled, onSelect }: QuickRepliesProps) {
  if (replies.length === 0) return null

  return (
    <div
      aria-label="Quick replies"
      className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 py-2"
    >
      {replies.map((label) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(label)}
          className="rounded-full border border-teal-700 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1"
        >
          {label}
        </button>
      ))}
    </div>
  )
}
