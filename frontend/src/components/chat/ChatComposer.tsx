// OWNER: B
import { useId, useRef, useState } from 'react'
import { Send } from 'lucide-react'

interface ChatComposerProps {
  pending: boolean
  onSend: (text: string) => void
}

/** Renders the customer message input form with accessible label and send button. */
export function ChatComposer({ pending, onSend }: ChatComposerProps) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const trimmed = text.trim()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!trimmed || pending) return
    onSend(trimmed)
    setText('')
    inputRef.current?.focus()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2.5"
    >
      <label htmlFor={inputId} className="sr-only">
        Type a message
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        value={text}
        maxLength={500}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type a message…"
        className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
      />
      <button
        type="submit"
        disabled={!trimmed || pending}
        aria-label="Send"
        className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1"
      >
        <span>Send</span>
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </form>
  )
}
