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
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {label}
        </button>
      ))}
    </div>
  )
}
