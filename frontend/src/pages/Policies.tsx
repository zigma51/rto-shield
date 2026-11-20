// OWNER: B
import { useCallback, useEffect, useState } from 'react'
import { ErrorNote } from '../components/ErrorNote'
import { PolicyForm } from '../components/PolicyForm'
import { api, MERCHANT_ID } from '../lib/api'
import type { MerchantPolicy } from '../lib/types'

/** Merchant policy configuration page for thresholds, COD rules, offers, and AI guardrails. */
export function Policies() {
  const [saved, setSaved] = useState<MerchantPolicy | null>(null)
  const [loadError, setLoadError] = useState<Error | null>(null)
  const [saveError, setSaveError] = useState<Error | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    api.getPolicy(MERCHANT_ID).then(
      (data) => { if (!ignore) { setSaved(data); setLoadError(null) } },
      (e: unknown) => { if (!ignore) setLoadError(e as Error) },
    )
    return () => { ignore = true }
  }, [reloadKey])

  const load = useCallback(() => {
    setLoadError(null)
    setReloadKey((k) => k + 1)
  }, [])

  async function handleSave(next: MerchantPolicy) {
    setSaving(true)
    setSaveError(null)
    setSavedMsg('')
    try {
      const updated = await api.putPolicy(next)
      setSaved(updated)
      setSavedMsg('Saved. New orders use this policy.')
    } catch (e) {
      setSaveError(e as Error)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="page-title">
          Policies
        </h1>
        <p className="text-sm text-slate-600">
          Configure risk bands, COD eligibility, and guardrails for {saved?.merchant_name ?? MERCHANT_ID}.
        </p>
      </header>

      <div aria-live="polite" className="sr-only">{savedMsg}</div>
      {savedMsg && (
        <p className="rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm font-medium text-teal-900">
          {savedMsg}
        </p>
      )}
      {saveError && <ErrorNote error={saveError} />}

      {loadError ? (
        <div className="space-y-3">
          <ErrorNote error={loadError} />
          <button
            type="button"
            onClick={() => void load()}
            className="btn-secondary transition-colors duration-150"
          >
            Retry
          </button>
        </div>
      ) : saved === null ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Loading merchant policy</span>
          <div className="h-40 rounded-xl bg-slate-200" />
          <div className="h-28 rounded-xl bg-slate-200" />
        </div>
      ) : (
        <PolicyForm key={JSON.stringify(saved)} policy={saved} onSave={handleSave} saving={saving} />
      )}
    </div>
  )
}
