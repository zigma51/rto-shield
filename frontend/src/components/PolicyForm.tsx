// OWNER: B
import { useState } from 'react'
import type { MerchantPolicy, Offer, RiskBand } from '../lib/types'
import { Money } from './Money'

const BANDS: RiskBand[] = ['LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH']
const OFFER_TYPES: Record<Offer['type'], string> = {
  PREPAID_DISCOUNT: 'Prepaid discount',
  PARTIAL_COD: 'Partial COD',
}

const inputCls = 'rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-ink disabled:bg-slate-100 disabled:text-slate-500'
const fieldCls = 'card p-5 space-y-4'
const legendCls = 'section-title px-1'

function ThresholdsSection({
  thresholds,
  onChange,
  error,
}: {
  thresholds: { medium: number; high: number; very_high: number }
  onChange: (key: 'medium' | 'high' | 'very_high', val: number) => void
  error: string | null
}) {
  const m = Math.round(thresholds.medium * 100)
  const h = Math.round(thresholds.high * 100)
  const v = Math.round(thresholds.very_high * 100)
  const items: { key: 'medium' | 'high' | 'very_high'; label: string; val: number }[] = [
    { key: 'medium', label: 'Medium threshold', val: thresholds.medium },
    { key: 'high', label: 'High threshold', val: thresholds.high },
    { key: 'very_high', label: 'Very high threshold', val: thresholds.very_high },
  ]
  return (
    <fieldset className={fieldCls}>
      <legend className={legendCls}>Risk thresholds</legend>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          {items.map(({ key, label, val }) => (
            <div key={key} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={`th-${key}`} className="text-sm font-medium text-ink">{label}</label>
                <input
                  id={`th-${key}`}
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={val}
                  onChange={(e) => onChange(key, Number(e.target.value))}
                  className={`${inputCls} w-28 tabular`}
                />
              </div>
              <input
                aria-label={`${label} slider`}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={val}
                onChange={(e) => onChange(key, Number(e.target.value))}
                className="w-full accent-neem"
              />
            </div>
          ))}
          {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
        </div>
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <div className="font-semibold text-ink">Band preview</div>
          <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="bg-emerald-600" style={{ width: `${Math.max(0, m)}%` }} />
            <div className="bg-amber-500" style={{ width: `${Math.max(0, h - m)}%` }} />
            <div className="bg-orange-600" style={{ width: `${Math.max(0, v - h)}%` }} />
            <div className="bg-rose-700" style={{ width: `${Math.max(0, 100 - v)}%` }} />
          </div>
          <ul className="space-y-1 text-sm tabular">
            <li>Low: below {m}%</li>
            <li>Medium: {m}% to {h}%</li>
            <li>High: {h}% to {v}%</li>
            <li>Very high: {v}% and above</li>
          </ul>
        </div>
      </div>
    </fieldset>
  )
}

function OffersSection({ offers }: { offers: Offer[] }) {
  return (
    <fieldset className={fieldCls}>
      <legend className={legendCls}>Offers</legend>
      <p className="text-sm text-slate-600">Offers are set by the merchant. The AI agent can only offer these.</p>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[15px]">
            <caption className="sr-only">Merchant prepaid offers</caption>
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm font-medium text-slate-600">
                <th scope="col" className="px-5 py-3.5">Label</th>
                <th scope="col" className="px-5 py-3.5">Type</th>
                <th scope="col" className="px-5 py-3.5">Value</th>
                <th scope="col" className="px-5 py-3.5">Minimum band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offers.map((o) => (
                <tr key={o.offer_id} className="transition-colors duration-150 hover:bg-slate-50">
                  <td className="px-5 py-3.5 font-medium text-ink">{o.label}</td>
                  <td className="px-5 py-3.5 text-slate-700">{OFFER_TYPES[o.type] ?? o.type}</td>
                  <td className="px-5 py-3.5 font-medium text-ink tabular"><Money value={o.value_inr} /></td>
                  <td className="px-5 py-3.5 text-slate-700">{o.min_band}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </fieldset>
  )
}

/** Editable merchant policy form with validation, live threshold preview, and reset/save controls. */
export function PolicyForm({
  policy,
  onSave,
  saving,
}: {
  policy: MerchantPolicy
  onSave: (next: MerchantPolicy) => Promise<void>
  saving: boolean
}) {
  const [draft, setDraft] = useState<MerchantPolicy>(policy)

  const { medium, high, very_high } = draft.thresholds
  const thresholdError = !(medium >= 0 && medium < high && high < very_high && very_high <= 1)
    ? 'Thresholds must stay ordered: 0 ≤ medium < high < very_high ≤ 1.'
    : null
  const disclosureLen = draft.ai_call_disclosure.trim().length
  const disclosureError = disclosureLen < 10 || disclosureLen > 300
    ? 'Disclosure must be between 10 and 300 characters.'
    : null
  const invalid = Boolean(thresholdError || disclosureError)

  function toggleBand(band: RiskBand) {
    const exists = draft.allow_cod_bands.includes(band)
    const next = exists ? draft.allow_cod_bands.filter((b) => b !== band) : [...draft.allow_cod_bands, band]
    setDraft({ ...draft, allow_cod_bands: next })
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (!invalid) void onSave(draft) }}
      className="space-y-8"
    >
      <ThresholdsSection
        thresholds={draft.thresholds}
        onChange={(k, v) => setDraft({ ...draft, thresholds: { ...draft.thresholds, [k]: v } })}
        error={thresholdError}
      />

      <fieldset className={fieldCls}>
        <legend className={legendCls}>Allowed COD bands</legend>
        <div className="flex flex-wrap gap-4">
          {BANDS.map((band) => (
            <label key={band} className="inline-flex items-center gap-2 text-[15px] text-ink">
              <input
                type="checkbox"
                checked={draft.allow_cod_bands.includes(band)}
                onChange={() => toggleBand(band)}
                className="h-4 w-4 rounded-lg border-slate-300 text-neem accent-neem"
              />
              <span>{band}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <OffersSection offers={draft.offers} />

      <fieldset className={fieldCls}>
        <legend className={legendCls}>Contact rules</legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Max contact attempts (1–5)
            <input type="number" min={1} max={5} value={draft.max_contact_attempts} onChange={(e) => setDraft({ ...draft, max_contact_attempts: Number(e.target.value) })} className={`${inputCls} tabular`} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Quiet hours start
            <input type="time" value={draft.quiet_hours.start} onChange={(e) => setDraft({ ...draft, quiet_hours: { ...draft.quiet_hours, start: e.target.value } })} className={`${inputCls} tabular`} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            Quiet hours end
            <input type="time" value={draft.quiet_hours.end} onChange={(e) => setDraft({ ...draft, quiet_hours: { ...draft.quiet_hours, end: e.target.value } })} className={`${inputCls} tabular`} />
          </label>
          <div className="flex flex-col gap-1.5 text-sm font-medium text-ink">
            <span>Timezone</span>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[15px] font-normal text-slate-700">{draft.quiet_hours.tz}</span>
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldCls}>
        <legend className={legendCls}>NDR rules</legend>
        <div className="flex flex-wrap items-center gap-6">
          <label className="inline-flex items-center gap-2 text-[15px] font-medium text-ink">
            <input type="checkbox" checked={draft.early_rto_enabled} onChange={(e) => setDraft({ ...draft, early_rto_enabled: e.target.checked })} className="h-4 w-4 rounded-lg border-slate-300 text-neem accent-neem" />
            <span>Enable early RTO after repeated failed attempts</span>
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <span>Early RTO after attempts (1–5)</span>
            <input type="number" min={1} max={5} disabled={!draft.early_rto_enabled} value={draft.early_rto_after_attempts} onChange={(e) => setDraft({ ...draft, early_rto_after_attempts: Number(e.target.value) })} className={`${inputCls} w-24 tabular`} />
          </label>
        </div>
      </fieldset>

      <fieldset className={fieldCls}>
        <legend className={legendCls}>AI call</legend>
        <label className="inline-flex items-center gap-2 text-[15px] font-medium text-ink">
          <input type="checkbox" checked={draft.require_address_readback} onChange={(e) => setDraft({ ...draft, require_address_readback: e.target.checked })} className="h-4 w-4 rounded-lg border-slate-300 text-neem accent-neem" />
          <span>Require address readback before saving address updates</span>
        </label>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-disclosure" className="text-sm font-medium text-ink">AI call disclosure (10–300 chars)</label>
            <span className="text-[13px] text-slate-600 tabular">{draft.ai_call_disclosure.length}/300</span>
          </div>
          <textarea id="ai-disclosure" rows={2} required minLength={10} maxLength={300} value={draft.ai_call_disclosure} onChange={(e) => setDraft({ ...draft, ai_call_disclosure: e.target.value })} className={`${inputCls} w-full`} />
          {disclosureError && <p role="alert" className="text-sm font-medium text-rose-700">{disclosureError}</p>}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="submit" disabled={invalid || saving} className="btn-primary transition-colors duration-150 disabled:cursor-not-allowed">
            {saving ? 'Saving…' : 'Save policy'}
          </button>
          <button type="button" onClick={() => setDraft(policy)} disabled={saving} className="btn-secondary transition-colors duration-150">
            Reset to saved
          </button>
        </div>
        <p className="text-sm text-slate-600">Merchant stays in control: the agent can only act inside these rules.</p>
      </div>
    </form>
  )
}
