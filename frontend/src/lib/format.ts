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
