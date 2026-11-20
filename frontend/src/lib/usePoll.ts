// OWNER: B
import { useCallback, useEffect, useRef, useState } from 'react'

/** Calls fn immediately and every `ms` while the tab is visible. */
export function usePoll<T>(fn: () => Promise<T>, ms = 2000, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const fnRef = useRef(fn)
  fnRef.current = fn
  const refresh = useCallback(async () => {
    try { setData(await fnRef.current()); setError(null) } catch (e) { setError(e as Error) }
  }, [])
  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, ms)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, refresh, ...deps])
  return { data, error, refresh }
}
