// OWNER: B
export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
export const pct = (x: number) => `${Math.round(x * 100)}%`
export function relTime(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 0) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return new Date(iso).toLocaleDateString('en-IN')
}

export const OUTCOME_LABELS: Record<string, string> = {
  CONFIRMED_PREPAID: 'Prepaid link sent (payment pending)',
  CONFIRMED_COD: 'Staying COD',
  ADDRESS_FIXED: 'Address fixed',
  DECLINED: 'Customer declined',
  HANDOFF: 'Handed to a person',
  NDR_DISPUTED: 'Attempt disputed (customer-reported)',
  REATTEMPT_REQUESTED: 'Reattempt scheduled',
  EARLY_RTO_REQUESTED: 'Return to origin requested',
  NDR_STATEMENT_RECORDED: 'Customer account noted',
  NO_ANSWER: 'No answer',
  OTHER: 'No clear outcome',
}

/** Map a raw interaction outcome string to a human-readable label. */
export function outcomeLabel(outcome: string | null | undefined): string {
  if (!outcome) return 'Call finished'
  return OUTCOME_LABELS[outcome] ?? outcome
}
