# W1-UI (C1) — Shared components, Overview, Orders (Nelson, branch `feat/ui-core`, fast model, ~2 h)
Runs in parallel with `feat/live-client` (use a git worktree).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md`, top of `prompts/C_frontend.md` (Visual direction + Accessibility), `frontend/src/lib/types.ts`, `frontend/src/lib/api.ts`, `frontend/src/components/Layout.tsx`.

## Allowed paths
`frontend/src/components/**`, `frontend/src/pages/Overview.tsx`, `frontend/src/pages/Orders.tsx`.
Do not edit `lib/types.ts` or `lib/api.ts` (if you need a change, list it under "Needs from others"). Layout.tsx: you may only fill the `aria-label="Demo controls"` div.

The backend may still return 501 for some endpoints. Every page must handle loading, empty and error states gracefully (show a short message, never raw JSON or a crash).

## 1. Shared components (`src/components/`)
| File | Props | Render |
|---|---|---|
| `RiskBadge.tsx` | `band: RiskBand \| null; score?: number` | pill with icon + text: LOW `ShieldCheck` green-700 on green-50; MEDIUM `Shield` amber-800 on amber-50; HIGH `ShieldAlert` orange-800 on orange-50; VERY_HIGH `ShieldX` red-800 on red-50; null → "Not scored" slate. Score shown as `0.72` (tabular). |
| `StateBadge.tsx` | `state: OrderState` | pill, text = state title-cased with spaces ("Awaiting call"); neutral slate except READY_TO_SHIP/DELIVERED green, CANCELLED/RTO_INITIATED red, NDR orange, HELD_FOR_REVIEW amber. Always text. |
| `SourceChip.tsx` | `source: Source` | small chip; labels: system_observed "System", customer_reported "Customer-reported", courier_reported "Courier-reported", merchant_action "Merchant", model_inferred "AI-inferred". |
| `ActorChip.tsx` | `actor: string` | lucide `Sparkles` icon + monospace text; teal for actors starting with `gemini` or `bigquery`, slate otherwise. `title` attribute explains ("Step performed by gemini-3.8-live"). |
| `SimulatedTag.tsx` | — | dashed-border chip "simulated". |
| `Money.tsx` | `value: number` | `inr(value)` with `tabular` class. |
| `KpiTile.tsx` | `label: string; value: string \| number; hint?: string; icon?: LucideIcon` | card with 32px value. |
| `EmptyState.tsx` | `title: string; children?: ReactNode` | centered muted text. |
| `ErrorNote.tsx` | `error: Error` | amber note "Couldn't load: <message>" with `role="status"`. |
| `ConfirmDialog.tsx` | `open, title, body, confirmLabel, onConfirm, onCancel` | accessible modal: `role="dialog"`, `aria-modal`, focus trapped on open, Esc closes, focus returns to trigger. No `window.confirm`. |
| `DemoControls.tsx` | — | "Reset demo" button → ConfirmDialog → `api.resetDemo()`; "New order" menu button (`aria-haspopup="menu"`, arrow keys + Esc) with items "Priya (hero)", "Rahul (NDR hero)", "Random order" → `api.newOrder(template)` → `navigate('/orders/' + order_id)`. Show a small inline status text after success/failure ("Demo reset · 32 orders"). |

Mount `<DemoControls />` inside the Layout's demo-controls div.

## 2. Overview page (`/`)
- `usePoll(api.metricsOverview, 2000)` and `usePoll(() => api.listOrders({ limit: 50 }), 2000)`.
- Row of KpiTiles: "COD orders", "Awaiting action" (`awaiting`), "Ready to ship", "Prepaid conversions", "Open NDR".
- "Risk mix" card: recharts horizontal stacked `BarChart` of `band_mix` (one bar). Colours: LOW `#15803d`, MEDIUM `#b45309`, HIGH `#c2410c`, VERY_HIGH `#b91c1c`. Below the chart render a text legend with counts (accessibility: data not only in the chart).
- "Needs attention" card: orders with state in [AWAITING_CALL, HELD_FOR_REVIEW, NDR, AWAITING_CONFIRMATION], max 8, newest first; each row: customer name, `<RiskBadge>`, `<StateBadge>`, `next_action`, and a link button "Open" → `/orders/:id`. Empty → EmptyState "Nothing needs attention right now."
- If metrics returns an error (e.g. 501), show tiles with "—" and a single ErrorNote; still render the attention list.

## 3. Orders page (`/orders`)
- Filter chips (toggle buttons with `aria-pressed`) for band (All, LOW, MEDIUM, HIGH, VERY_HIGH) and state (All, Awaiting call, Awaiting confirmation, Held, Ready, Shipped, NDR, Delivered, RTO). Filters go to `api.listOrders({ band, state })`; keep them in the URL query (`useSearchParams`).
- Semantic `<table>` with `<caption className="sr-only">Orders</caption>` and `<th scope="col">`: Order (order_id + merchant_order_id small), Customer (name + city), Value (`<Money>`), Payment (mode + status text), Risk (`<RiskBadge>`), State (`<StateBadge>`), Next action, Updated (`relTime`).
- Row click AND Enter key navigate to the detail page; the order id cell is a real `<Link>` (keyboard accessible).
- New rows (order_id not seen in previous poll) get a 2-second `bg-teal-50` highlight (respect reduced motion: no animation, just the background).
- Empty → EmptyState "No orders yet. Use New order ▸ to create one."

## Verify (paste output)
```bash
cd frontend && npm run lint && npm run typecheck && npm run build
```
Manual with backend running in memory mode (`REPO_BACKEND=memory uvicorn app.main:app --port 8000`) and `npm run dev`:
1. Overview renders with no console errors even if metrics returns 501.
2. Reset demo opens the dialog; Esc closes it; confirm calls the API.
3. Orders page: filters update the URL; keyboard Tab reaches every filter, row link and button with visible focus.
Report PASS/FAIL for each.

Commits: `feat: shared UI components`, `feat: overview and orders pages`.
