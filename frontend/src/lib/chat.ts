// OWNER: B
import type { Interaction, Order, TranscriptLine } from './types'

export interface TextPart {
  kind: 'text' | 'pay'
  value: string
}

/** Returns the newest WHATSAPP_SIM interaction for an order, or null. */
export function latestChat(interactions: Interaction[]): Interaction | null {
  const chats = interactions
    .filter((i) => i.channel === 'WHATSAPP_SIM')
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
  return chats.length > 0 ? chats[chats.length - 1] : null
}

/** Filters an interaction transcript to agent and customer text lines. */
export function visibleMessages(i: Interaction | null): TranscriptLine[] {
  if (!i || !Array.isArray(i.transcript)) return []
  return i.transcript.filter(
    (m) =>
      (m.role === 'agent' || m.role === 'customer') &&
      typeof m.text === 'string' &&
      m.text.length > 0,
  )
}

/** Returns true if token is a same-origin or relative /pay/ link. */
export function isPayUrl(
  token: string,
  origin = typeof window !== 'undefined' ? window.location.origin : '',
): boolean {
  if (token.startsWith('/pay/')) return true
  try {
    const url = new URL(token)
    return url.origin === origin && url.pathname.startsWith('/pay/')
  } catch {
    return false
  }
}

/** Splits message text into plain text and /pay/ link segments. */
export function splitLinks(text: string): TextPart[] {
  const pattern = /(https?:\/\/[^\s]+|\/pay\/[^\s]+)/g
  const parts: TextPart[] = []
  let lastIndex = 0

  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0
    let token = match[0]
    const trailing = token.match(/[.,!?)]+$/)?.[0] ?? ''
    if (trailing) token = token.slice(0, -trailing.length)

    if (index > lastIndex) {
      parts.push({ kind: 'text', value: text.slice(lastIndex, index) })
    }
    parts.push({ kind: isPayUrl(token) ? 'pay' : 'text', value: token })
    if (trailing) {
      parts.push({ kind: 'text', value: trailing })
    }
    lastIndex = index + match[0].length
  }

  if (lastIndex < text.length) {
    parts.push({ kind: 'text', value: text.slice(lastIndex) })
  }
  return parts.length > 0 ? parts : [{ kind: 'text', value: text }]
}

/** Returns up to two uppercase initials for a merchant name. */
export function initialsFor(name: string): string {
  const words = name.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w))
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'AI'
}

/** Returns context-appropriate quick reply labels for the order state. */
export function quickRepliesFor(order: Order): string[] {
  if (order.state === 'AWAITING_CONFIRMATION' || order.state === 'AWAITING_CALL') {
    const replies = [
      'YES, confirm my order',
      'Pay online',
      'Cash on delivery',
      'Cancel my order',
      'Talk to a person',
    ]
    return replies.filter((label) => {
      if (label === 'Pay online' && order.payment.mode === 'PREPAID') return false
      if (label === 'Cash on delivery' && order.risk?.band === 'VERY_HIGH') return false
      return true
    })
  }
  if (order.state === 'NDR') {
    return [
      'Courier did not come',
      'Please deliver tomorrow evening',
      'Talk to a person',
    ]
  }
  return []
}
