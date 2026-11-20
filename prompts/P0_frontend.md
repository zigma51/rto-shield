# P0-FRONTEND — Frontend skeleton (Nelson, branch `p0/frontend`, fast model, ~40 min)

## Read first (in order)
1. `prompts/00_AGENT_RULES.md`
2. `AGENTS.md`
3. `docs/02_CONTRACTS.md` (sections 1, 2, 6)
4. The "Visual direction" and "Accessibility" paragraphs at the top of `prompts/C_frontend.md`

## Goal
A Vite + React + TypeScript + Tailwind app with every route, the shared layout, exact TypeScript mirrors of the contracts, a typed API client and a polling hook. Pages are empty shells. Lint, typecheck and build pass.

## Allowed paths
`frontend/**` only.

## Step 1 — Create the project (run exactly)
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install react-router-dom lucide-react recharts @google/genai
npm install -D tailwindcss @tailwindcss/vite
```
Do not install any other package. Keep the React version the template installs.

## Step 2 — Configure
### `frontend/vite.config.ts` (replace whole file)
```ts
// OWNER: B
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
      '/webhooks': 'http://localhost:8000',
      '/pay': 'http://localhost:8000',
    },
  },
})
```
### `frontend/src/index.css` (replace whole file)
```css
@import "tailwindcss";

:root { font-family: Inter, ui-sans-serif, system-ui, sans-serif; font-size: 14px; }
.tabular { font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
```
### `frontend/package.json` scripts
Keep the template's `dev`, `build`, `lint`, `preview`. Add `"typecheck": "tsc -b --noEmit"`. If `tsc -b --noEmit` errors because of project references, use `"typecheck": "tsc --noEmit -p tsconfig.app.json"` and say so in the report.
### Delete template demo content
Remove `src/App.css`, `src/assets/react.svg` and `public/vite.svg` usage. (This is inside your allowed path; it's the only deletion allowed.) Set `index.html` `<title>` to `RTO Shield AI` and `<html lang="en">`.

## Step 3 — Files to create (every file starts with `// OWNER: B`)
```
src/main.tsx
src/App.tsx
src/lib/types.ts
src/lib/api.ts
src/lib/usePoll.ts
src/lib/format.ts
src/components/Layout.tsx
src/components/DemoBanner.tsx
src/pages/Overview.tsx
src/pages/Orders.tsx
src/pages/OrderDetail.tsx
src/pages/Ndr.tsx
src/pages/Policies.tsx
src/pages/Impact.tsx
src/pages/VoiceLab.tsx
src/pages/NotFound.tsx
src/voice/.gitkeep
```

### `src/lib/types.ts` (exact)
```ts
// OWNER: B
// Mirrors docs/02_CONTRACTS.md sections 1, 2 and 6. Do not rename fields.
export type PaymentMode = 'COD' | 'PREPAID' | 'PARTIAL_COD'
export type PaymentStatus = 'PENDING' | 'LINK_SENT' | 'PAID' | 'COD_APPROVED' | 'FAILED'
export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'
export type IntentStatus = 'UNKNOWN' | 'CONFIRMED' | 'DECLINED'
export type AddressStatus = 'INCOMPLETE' | 'NEEDS_REVIEW' | 'VERIFIED' | 'CORRECTED'
export type OrderState =
  | 'RECEIVED' | 'SCORED' | 'AWAITING_CONFIRMATION' | 'AWAITING_CALL' | 'HELD_FOR_REVIEW'
  | 'READY_TO_SHIP' | 'CANCELLED' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'NDR' | 'DELIVERED' | 'RTO_INITIATED'
export type Channel = 'SYSTEM' | 'WHATSAPP_SIM' | 'VOICE' | 'DASHBOARD' | 'COURIER' | 'PAYMENT'
export type Source = 'system_observed' | 'customer_reported' | 'courier_reported' | 'merchant_action' | 'model_inferred'
export type Workflow = 'PRE_DISPATCH' | 'NDR_RECOVERY'
export type NdrReason = 'CUSTOMER_UNAVAILABLE' | 'ADDRESS_NOT_FOUND' | 'CUSTOMER_REFUSED' | 'PHONE_UNREACHABLE' | 'COD_NOT_READY'
export type NdrCaseStatus = 'OPEN' | 'CUSTOMER_CONTACTED' | 'DISPUTE_FILED' | 'REATTEMPT_REQUESTED' | 'EARLY_RTO_REQUESTED' | 'CLOSED'

export interface Address {
  raw: string
  flat_house: string | null; building: string | null; street: string | null; landmark: string | null
  locality: string | null; city: string | null; state: string | null; pincode: string | null
  missing_fields: string[]; issues: string[]; completeness_score: number
  lat: number | null; lng: number | null
}
export interface Customer { customer_id: string; name: string; phone: string; preferred_language: string; prior_orders: number; prior_rto: number }
export interface LineItem { sku: string; name: string; qty: number; price_inr: number }
export interface Payment { mode: PaymentMode; status: PaymentStatus; amount_inr: number; link_id: string | null; link_url: string | null; offer_id: string | null; paid_at: string | null }
export interface RiskReason { code: string; label: string; weight: number }
export interface RiskAssessment { score: number; band: RiskBand; ml_score: number | null; rules_score: number; method: string; reasons: RiskReason[]; model_version: string | null; scored_at: string }
export interface NdrAttempt { attempt_no: number; reason: NdrReason; courier_event_id: string; ts: string }
export interface NdrStatement { courier_visited: 'yes' | 'no' | 'unsure'; courier_called: 'yes' | 'no' | 'unsure'; next_slot?: string; notes?: string; source: 'customer_reported'; ts: string }
export interface NdrCase { case_id: string; order_id: string; status: NdrCaseStatus; attempts: NdrAttempt[]; customer_statement: NdrStatement | null; dispute_id: string | null; reattempt_requested_for: string | null; early_rto_requested: boolean }
export interface Order {
  order_id: string; merchant_id: string; merchant_order_id: string; created_at: string; state: OrderState
  customer: Customer; items: LineItem[]; order_value_inr: number; payment: Payment; address: Address
  address_status: AddressStatus; intent_status: IntentStatus; risk: RiskAssessment | null; next_action: string | null
  ndr_case: NdrCase | null; courier_awb: string | null; attempt_count: number; is_demo_hero: boolean; simulated: boolean; updated_at: string
}
export interface TimelineEvent { event_id: string; order_id: string; ts: string; type: string; title: string; detail: Record<string, unknown>; channel: Channel; source: Source; actor: string; simulated: boolean }
export interface TranscriptLine { role: 'agent' | 'customer'; text: string; ts: string }
export interface Interaction { interaction_id: string; order_id: string; channel: Channel; workflow: Workflow; language: string; started_at: string; ended_at: string | null; transcript: TranscriptLine[]; summary: string | null; outcome: string | null }
export interface Offer { offer_id: string; label: string; type: 'PREPAID_DISCOUNT' | 'PARTIAL_COD'; value_inr: number; min_band: RiskBand }
export interface MerchantPolicy {
  merchant_id: string; merchant_name: string; thresholds: { medium: number; high: number; very_high: number }
  allow_cod_bands: RiskBand[]; offers: Offer[]; max_contact_attempts: number
  quiet_hours: { start: string; end: string; tz: string }; early_rto_enabled: boolean; early_rto_after_attempts: number
  require_address_readback: boolean; ai_call_disclosure: string
}
export interface ToolResult { ok: boolean; tool: string; message_for_agent: string; data: Record<string, unknown>; policy_blocked: boolean; block_reason: string | null; order_state: OrderState | null }

// API shapes
export interface OrdersResponse { orders: Order[] }
export interface OrderDetailResponse { order: Order; events: TimelineEvent[]; interactions: Interaction[] }
export type OrderAction = 'APPROVE_COD' | 'HOLD' | 'CANCEL' | 'DISPATCH' | 'FAST_FORWARD_NO_REPLY'
export interface MetricsOverview { cod_orders: number; band_mix: Partial<Record<RiskBand, number>>; awaiting: number; ready: number; prepaid_conversions: number; ndr_open: number; interventions: { whatsapp: number; voice: number } }
export type DemoTemplate = 'PRIYA_HERO' | 'RAHUL_NDR_HERO' | 'RANDOM'
export type CourierStatus = 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'NDR' | 'DELIVERED' | 'RTO_INITIATED'
export interface VoiceSessionResponse { interaction_id: string; token: string; model: string; config: Record<string, unknown> }
export interface MessageResponse { reply_text: string; actions_taken: ToolResult[]; interaction_id: string }
```

### `src/lib/api.ts` (exact)
```ts
// OWNER: B
import type {
  Address, CourierStatus, DemoTemplate, MerchantPolicy, MessageResponse, MetricsOverview, NdrReason,
  OrderAction, OrderDetailResponse, OrdersResponse, Order, ToolResult, TranscriptLine, VoiceSessionResponse, Workflow,
} from './types'

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    let detail = res.statusText
    try { detail = (await res.json()).detail ?? detail } catch { /* body was not JSON */ }
    throw new ApiError(res.status, String(detail))
  }
  return res.json() as Promise<T>
}
const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) })

export const api = {
  listOrders: (p: { state?: string; band?: string; limit?: number } = {}) => {
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]))
    return request<OrdersResponse>(`/api/orders${q.size ? `?${q}` : ''}`)
  },
  getOrder: (id: string) => request<OrderDetailResponse>(`/api/orders/${id}`),
  orderAction: (id: string, action: OrderAction, note?: string) => post<{ order: Order }>(`/api/orders/${id}/actions`, { action, note }),
  getPolicy: (m: string) => request<MerchantPolicy>(`/api/policy/${m}`),
  putPolicy: (p: MerchantPolicy) => request<MerchantPolicy>(`/api/policy/${p.merchant_id}`, { method: 'PUT', body: JSON.stringify(p) }),
  metricsOverview: () => request<MetricsOverview>('/api/metrics/overview'),
  metricsImpact: () => request<Record<string, unknown>>('/api/metrics/impact'),
  analyzeAddress: (raw: string, city?: string, pincode?: string) => post<Address>('/api/address/analyze', { raw, city, pincode }),
  resetDemo: () => post<{ count: number }>('/api/demo/reset'),
  newOrder: (template: DemoTemplate) => post<{ order_id: string }>('/api/demo/new-order', { template }),
  simCourier: (order_id: string, status: CourierStatus, ndr_reason?: NdrReason) => post<{ ok: boolean; state: string | null }>('/api/sim/courier', { order_id, status, ndr_reason }),
  voiceSession: (order_id: string, workflow: Workflow, language?: 'hi' | 'en' | 'mr') => post<VoiceSessionResponse>('/api/voice/session', { order_id, workflow, language }),
  voiceTranscript: (interaction_id: string, items: TranscriptLine[]) => post<{ ok: boolean }>(`/api/voice/${interaction_id}/transcript`, { items }),
  voiceEnd: (interaction_id: string, reason: string) => post<{ summary: string; outcome: string }>(`/api/voice/${interaction_id}/end`, { reason }),
  callTool: (tool: string, order_id: string, interaction_id: string | null, args: Record<string, unknown>) => post<ToolResult>(`/api/tools/${tool}`, { order_id, interaction_id, args }),
  sendMessage: (order_id: string, text: string) => post<MessageResponse>(`/api/orders/${order_id}/messages`, { text }),
}
export const MERCHANT_ID = 'kesar-demo'
```

### `src/lib/usePoll.ts` (exact)
```ts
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
```

### `src/lib/format.ts`
```ts
// OWNER: B
export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
export const pct = (x: number) => `${Math.round(x * 100)}%`
export function relTime(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return new Date(iso).toLocaleDateString('en-IN')
}
```

### `src/main.tsx`
Render `<BrowserRouter><App /></BrowserRouter>` into `#root` inside `StrictMode`; import `./index.css`.

### `src/App.tsx`
`<Routes>` inside `<Layout>`: `/` Overview, `/orders` Orders, `/orders/:id` OrderDetail, `/ndr` Ndr, `/policies` Policies, `/impact` Impact, `/voice-lab` VoiceLab, `*` NotFound.

### `src/components/Layout.tsx`
- Skip link first: `<a href="#main" className="sr-only focus:not-sr-only ...">Skip to content</a>`.
- `<header>`: brand "RTO Shield AI", merchant label "Kesar & Co. Ayurveda (demo)". Leave a `div` with `aria-label="Demo controls"` empty; C1 fills it.
- `<DemoBanner />` under header: text "Demo environment · synthetic orders · simulated courier & payment events", `role="note"`.
- `<nav aria-label="Primary">` sidebar with `NavLink`s (Overview, Orders, NDR, Policies, Impact, Voice lab) using lucide icons `LayoutDashboard, Package, Truck, SlidersHorizontal, BarChart3, Mic`; active link has `aria-current="page"` (NavLink does this) plus teal background.
- `<main id="main" tabIndex={-1}>` renders children.
- Every interactive element: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700`.
- Colours: page `bg-slate-50`, cards `bg-white`, accent `teal-700`, text `slate-900`/`slate-600`.

### Pages
Each page renders `<h1 className="text-2xl font-semibold">Title</h1>` and one line `<p className="text-slate-600">Coming in <prompt-id>.</p>`: Overview → C1, Orders → C1, OrderDetail → C2 (show the `:id` param), Ndr → C4, Policies → C4, Impact → C4, VoiceLab → B1, NotFound → link back to Overview.

## Step 4 — Verify (run all, paste output)
```bash
cd frontend
npm run lint
npm run typecheck
npm run build
grep -rn "OWNER: B" src | wc -l        # must be >= 15
grep -rn "AIza" dist || echo "no keys in bundle"
```
Then `npm run dev`, open http://localhost:5173, click through every nav link with the keyboard only (Tab / Enter) and confirm focus is visible. Report what you saw.

## Step 5 — Commit and push
`git add -A && git commit -m "feat: frontend skeleton with contract types" && git push -u origin HEAD`

Final report in the format from `prompts/00_AGENT_RULES.md`.
