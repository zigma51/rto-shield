# W2-PAGES (C4a) — NDR, Policies and Impact pages (Nelson, branch `feat/pages-ndr-policy-impact`, fast model, medium effort, ~1.5 h)
Frontend only. Replaces the placeholder pages `Ndr.tsx`, `Policies.tsx`, `Impact.tsx`. All backend endpoints it needs already exist or are being finished on `feat/ndr-courier` (metrics/impact, courier simulator). Start now: the pages must work against the memory backend with seeded data (RS-1025..RS-1027 are seeded NDR cases).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b (accessibility), `docs/02_CONTRACTS.md` §2 (`NdrCase`, `MerchantPolicy`, `Offer`) and §6, `frontend/src/lib/{api.ts,types.ts,format.ts,usePoll.ts}`, existing components in `frontend/src/components/`, and `frontend/src/pages/{Orders,OrderDetail}.tsx` (copy their styling and Tailwind patterns).

## Allowed paths
`frontend/src/pages/Ndr.tsx`, `Policies.tsx`, `Impact.tsx` (replace the stubs) and these NEW files, each starting with `// OWNER: B`: `frontend/src/components/NdrTable.tsx`, `PolicyForm.tsx`, `ImpactTiles.tsx`.
`frontend/src/lib/api.ts` and `types.ts`: ADDITIVE edits only, and only when a needed function or type is missing (check first): `api.getPolicy(merchantId)`, `api.putPolicy(merchantId, policy)`, `api.getImpact()`, `api.simCourier({order_id, status, ndr_reason?})`, types `MerchantPolicy`, `Offer`, `ImpactMetrics`. Do not change existing signatures. Do NOT edit `App.tsx`, `Layout.tsx`, existing components, `package.json`, or anything outside `frontend/src`. No new dependencies; icons from `lucide-react`; charts (if any) with the already-installed `recharts` only.
Merchant id is the constant already used in the app for the demo merchant (`kesar-demo`); read how `Layout.tsx` or `api.ts` references it and reuse it, never hard-code it in a second place.

## 1. `/ndr` — NDR cases
Data: `usePoll(() => api.listOrders({limit: 200}), 2000)`; keep orders where `order.ndr_case` is not null; sort open cases first (status not CLOSED), then newest `updated_at`.
Page: `<h1>` "Failed deliveries (NDR)", a one-line explainer "Customer statements are reported by the customer, not proof."; summary chips: Open, Disputed, Reattempt booked, Early return (counts by `ndr_case.status`).
`<NdrTable orders>`: a real `<table>` with `<caption class="sr-only">`, columns:
1. Order (link to `/orders/{order_id}`, shows `merchant_order_id`), customer name.
2. Attempts: `attempt_count` plus a chip per attempt with the reason in words (CUSTOMER_UNAVAILABLE→"Customer unavailable", ADDRESS_NOT_FOUND→"Address not found", CUSTOMER_REFUSED→"Customer refused", PHONE_UNREACHABLE→"Phone unreachable", COD_NOT_READY→"COD cash not ready").
3. Case status as TEXT (OPEN→"Open", CUSTOMER_CONTACTED→"Customer contacted", DISPUTE_FILED→"Attempt disputed", REATTEMPT_REQUESTED→"Reattempt requested", EARLY_RTO_REQUESTED→"Early return requested", CLOSED→"Closed"). Never colour alone.
4. Customer statement: if present show "Courier visited: yes/no/unsure", "Courier called: …", next slot, and a visible tag "Customer-reported" (use `SourceChip` with source `customer_reported` if it supports it, else a plain tag). Absent → "No statement yet".
5. Dispute / reattempt: dispute id when present with the text "Attempt disputed / customer-reported"; `reattempt_requested_for` via the existing date formatter, else "—".
6. Actions (see below).
Row actions (real buttons, disabled with a visible hint when not applicable; all call `api.simCourier` or navigate):
- "Open order" link (always).
- "Simulate: out for delivery" (enabled when `order.state === 'NDR'`) → `simCourier({order_id, status:'OUT_FOR_DELIVERY'})`.
- "Simulate 2nd NDR" (enabled when `order.state === 'OUT_FOR_DELIVERY'`) → `simCourier({order_id, status:'NDR', ndr_reason:'CUSTOMER_UNAVAILABLE'})`.
- Recovery call is added by another branch; render a disabled button "Recovery call (coming next)".
Each action: `busy` state per row, success text in an `aria-live="polite"` region, errors with `<ErrorNote>` (a 409 from the backend means "not allowed from this state"; show its message). Refresh the poll immediately after success.
Empty → `<EmptyState>` "No failed deliveries yet. Use Simulate on an order to create one."

## 2. `/policies` — merchant policy form
Data: `api.getPolicy(MERCHANT_ID)` once on mount (loading skeleton with `role="status"`, error with `<ErrorNote>` and a Retry button). Keep a local draft copy; "Reset to saved" restores it.
`<PolicyForm policy onSave>` sections (each a `<fieldset>` with `<legend>`):
1. **Risk thresholds**: three number inputs with matching range sliders (`medium`, `high`, `very_high`, step 0.01, 0–1) that stay ordered (`medium < high < very_high`; if the user breaks it show an inline error and disable Save). Live preview: four band ranges as text ("Low: below 35%", "Medium: 35% to 60%", …) and a simple stacked bar (`aria-hidden`) beside them.
2. **Allowed COD bands**: four checkboxes LOW/MEDIUM/HIGH/VERY_HIGH → `allow_cod_bands`.
3. **Offers** (read-only table): label, type in words, value (`<Money>` for INR), minimum band. Note: "Offers are set by the merchant. The AI agent can only offer these."
4. **Contact rules**: `max_contact_attempts` (1–5 number), quiet hours start/end (`type="time"`), timezone shown read-only.
5. **NDR rules**: toggle `early_rto_enabled` (a checkbox with a clear label), `early_rto_after_attempts` (1–5, disabled when the toggle is off).
6. **AI call**: `require_address_readback` checkbox; `ai_call_disclosure` textarea (required, 10–300 chars, with a live character count).
Every control has a visible `<label>` (or `aria-label`), visible focus rings, and errors in text.
Save → `api.putPolicy(MERCHANT_ID, draft)`; on success replace saved copy and show "Saved. New orders use this policy." (`aria-live`); on failure `<ErrorNote>`. Footer note: "Merchant stays in control: the agent can only act inside these rules."

## 3. `/impact` — simulated impact
Data: `api.getImpact()` once on mount (same loading/error pattern). Shape: `{label: string, currency?: string, items: {id, title, value, unit, label}[], model?: {...}}`. `model` is optional and may be absent; types must model it as `Record<string, unknown> | undefined`.
`<ImpactTiles items>`: a responsive grid of cards: big value (`unit` "%" → `22%`, "INR" → `<Money>`, otherwise `12,000 orders` via `toLocaleString('en-IN')`), the `title`, and the item's `label` as a visible tag (reuse `SimulatedTag` styling when the label starts with "Simulated"). Every number must show its label; never render a value without it.
Page header: `<h1>` "Impact (simulated)" and a prominent banner with the top-level `label`: "Assumptions, not measured results. Pilots with merchants will measure this for real."
Optional chart: a recharts bar chart "Return rate: without vs with RTO Shield" built from items with ids `baseline_rto_rate` and `shield_rto_rate` ONLY when both exist; give the chart a `role="img"` with an `aria-label` that states both values, and a hidden table equivalent is not required.
Optional "Model" card: render only when `model` is present: show `model.type`, `model.auc` (formatted to 2 decimals) and `model.top_features` (array of `{name, importance}`) as a horizontal bar list; label it "BigQuery ML holdout (synthetic data)". When `model` is absent, render nothing for it (no placeholder).

## 4. Quality (checked by reviewer)
Semantic landmarks, one `<h1>` per page, `<h2>` per section; keyboard reachable, visible focus; contrast AA; status never by colour alone; no `any`; no unused imports; each component ≤ 150 lines (split helpers if longer); first-line comment on each exported component; no inline `style` except bar widths; no `dangerouslySetInnerHTML`.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Then run the backend (`REPO_BACKEND=memory uvicorn app.main:app --port 8000` from `backend/`) and `npm run dev`, call `POST /api/demo/reset`, and report what you saw on `/ndr` (the three seeded cases), `/policies` (change the early-RTO attempts to 3, Save, reload: persisted?) and `/impact` (if the backend still returns an empty list, say so; that means `feat/ndr-courier` is not merged yet). If you cannot run a browser, write "NOT visually verified".
Commits: `feat: ndr page`, `feat: policies page`, `feat: impact page`.
