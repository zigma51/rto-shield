// OWNER: B
import { inr } from '../lib/format'

/** Renders an integer rupee amount with Indian digit grouping and tabular numerals. */
export function Money({ value }: { value: number }) {
  return <span className="tabular">{inr(value)}</span>
}
