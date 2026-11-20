# W2-DETAIL (C2) — Order detail page: timeline, risk, address, merchant actions (Nelson, branch `feat/order-detail`, fast model, medium effort, ~1.5 h)
Frontend only. Uses existing API: `api.getOrder`, `api.orderAction`. Backend already serves `GET /api/orders/{id}` and `POST /api/orders/{id}/actions`. Start now (no other branch needed).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b (accessibility), `docs/02_CONTRACTS.md` §2 and §4, `frontend/src/lib/{api.ts,types.ts,format.ts,usePoll.ts}`, existing components in `frontend/src/components/` (`RiskBadge`, `StateBadge`, `SourceChip`, `ActorChip`, `SimulatedTag`, `Money`, `ErrorNote`, `EmptyState`, `ConfirmDialog`) and `frontend/src/pages/Orders.tsx` (follow its styling and Tailwind patterns).

## Allowed paths
`frontend/src/pages/OrderDetail.tsx` (replace the stub) and these NEW files, each starting with `// OWNER: B`:
`frontend/src/components/Timeline.tsx`, `RiskCard.tsx`, `AddressCard.tsx`, `PaymentCard.tsx`, `OrderActions.tsx`, `InteractionList.tsx`, `CallPanelSlot.tsx`.
Do NOT edit `types.ts`, `api.ts`, `App.tsx`, `Layout.tsx`, existing components, `package.json`, or anything outside `frontend/src`. No new dependencies; icons from `lucide-react` only.

## 1. Data and polling (OrderDetail.tsx)
- `const { id } = useParams()`. `usePoll(() => api.getOrder(id!), 2000, [id])` → `{order, events, interactions}`.
- Loading (first fetch, `data === null && error === null`): a skeleton block with `role="status"` and visually hidden text "Loading order". Error with no data: `<ErrorNote error={error} />` plus a link back to `/orders`. If an error occurs while data exists, keep showing the data and add an inline `ErrorNote`.
- Keep a local `actionError` and `busy` state for actions; after a successful action call the `refresh` function returned by `usePoll` immediately.

## 2. Page layout (desktop two columns `lg:grid-cols-3`; stacks on mobile)
Header (full width): `<h1>` "Order {order.merchant_order_id}" with small muted text `{order.order_id}`; `<StateBadge state>`; `<RiskBadge band={order.risk?.band ?? null} score={order.risk?.score} />`; `<SimulatedTag />` when `order.simulated`; a "Next action" line from `order.next_action` (omit when null); a "Back to orders" link.
Left column (span 1), cards in this order:
1. **Customer & items** card: name, phone, language label (hi→Hindi, en→English, mr→Marathi, else the code), `prior_orders` and `prior_rto` as "Previous orders: N · Returned: N"; item list (`qty × name`, price with `<Money>`); order total `<Money>`.
2. `<PaymentCard payment={order.payment} />`.
3. `<AddressCard address={order.address} status={order.address_status} />`.
4. `<RiskCard risk={order.risk} />`.
5. `<OrderActions order={order} busy onAction />`.
Right column (span 2): `<CallPanelSlot order={order} />`, then `<Timeline events={events} />`, then `<InteractionList interactions={interactions} />`.

## 3. Components (props are exact)
**PaymentCard `{payment: Payment}`** — mode, status (text label, e.g. "Link sent", "Paid", "COD approved"; never colour alone), amount (`<Money>`), offer id when present, payment link as a plain text URL with a "Open test payment page" `<a target="_blank" rel="noreferrer">` when `link_url` exists, `paid_at` via `relTime`. A visible note when status is not `PAID`: "Payment is confirmed only by the payment provider callback."

**AddressCard `{address: Address, status: AddressStatus}`** — the raw address in a `<blockquote>`; a `<dl>` of structured fields (Flat/house, Building, Street, Landmark, Locality, City, State, Pincode) showing "—" for null; a completeness line "Completeness: {pct(score)}" with a `<progress>` or `role="meter"` element with `aria-valuenow/min/max` and label; `missing_fields` rendered as chips with human labels (flat_house→"Flat / house", building→"Building", landmark→"Landmark", pincode→"Pincode"); `issues` rendered as chips with labels (PINCODE_CITY_MISMATCH→"Pincode and city don't match", PINCODE_INVALID→"Pincode looks invalid", else the raw code); the `status` as text.

**RiskCard `{risk: RiskAssessment | null}`** — null → `<EmptyState>` "Not scored yet". Otherwise: big tabular score as a percentage plus `<RiskBadge>`; a line "Method: {method === 'rules_only' ? 'Rules only' : 'BigQuery ML + rules'}"; when present `ml_score` and `rules_score` as two labelled numbers; the reasons as an ordered list sorted by `Math.abs(weight)` descending, each row: label, a signed text value (`+15` / `−15` percentage points, `Math.round(weight*100)`), and a horizontal bar whose width is `Math.min(100, Math.abs(weight)*250)%` with `aria-hidden`. Negative weights get the text "lowers risk". Footer: "AI explains. Merchant policy decides."

**Timeline `{events: TimelineEvent[]}`** — an `<ol>` oldest→newest (as received), `aria-label="Order timeline"`. Each item: a lucide icon chosen by `channel` (SYSTEM→`Cpu`, WHATSAPP_SIM→`MessageCircle`, VOICE→`Phone`, DASHBOARD→`LayoutDashboard`, COURIER→`Truck`, PAYMENT→`CreditCard`) with `aria-hidden`, the title, `relTime(ts)` inside `<time dateTime={ts}>`, `<SourceChip source>`, `<ActorChip actor>`, and `<SimulatedTag />` when `simulated`. Events with `type === 'POLICY_BLOCKED'` get a visible text prefix "Blocked by policy:" and an extra ring (`ring-1 ring-amber-300`). If `detail` has keys, render `<details><summary>Details</summary>` with a `<dl>` of `key: value` (values `String()`ed or `JSON.stringify` for objects; never render raw HTML). Empty list → `<EmptyState>`.

**InteractionList `{interactions: Interaction[]}`** — heading "Conversations". Each interaction: channel + workflow label, started time, `outcome` and `summary` when present, and a `<details>` "Transcript ({n} lines)" listing lines as `Agent:`/`Customer:` rows. Empty → text "No conversations yet."

**CallPanelSlot `{order: Order}`** — a card titled "Customer contact" that currently shows the text "Voice call and WhatsApp simulator are added in the next step." and (HIGH/VERY_HIGH, state AWAITING_CALL) a disabled button "Call customer (coming next)". Keep it self-contained; another branch will replace this file, so put nothing else in it.

**OrderActions `{order: Order, busy: boolean, onAction: (a: OrderAction) => Promise<void>}`** — buttons with enablement rules (disabled buttons keep a `title`/visible hint explaining why):
| Action | Label | Enabled when |
|---|---|---|
| `APPROVE_COD` | Approve COD | state in AWAITING_CONFIRMATION, AWAITING_CALL, HELD_FOR_REVIEW and `payment.mode === 'COD'` |
| `HOLD` | Hold for review | state not in CANCELLED, DELIVERED, RTO_INITIATED, HELD_FOR_REVIEW |
| `CANCEL` | Cancel order | state in RECEIVED, SCORED, AWAITING_CONFIRMATION, AWAITING_CALL, HELD_FOR_REVIEW, READY_TO_SHIP |
| `DISPATCH` | Dispatch (simulated) | state === READY_TO_SHIP |
| `FAST_FORWARD_NO_REPLY` | Simulate "no reply" | state in AWAITING_CONFIRMATION, AWAITING_CALL; label suffix "(demo)" |
`CANCEL` and `HOLD` open `<ConfirmDialog>` first (read the real prop names from the component). Buttons are real `<button type="button">`, with visible focus rings, and `aria-busy` while `busy`. Show success text in an `aria-live="polite"` region ("Action done: …") and failures via `ErrorNote`.

`onAction` in OrderDetail: `await api.orderAction(order.order_id, action)`; catch → `actionError`; finally `refresh()`.

## 4. Accessibility and quality (checked by reviewer)
Semantic landmarks (`<section aria-labelledby>`), one `<h1>`, `<h2>` per card; every interactive element reachable by keyboard with visible focus; contrast AA (use slate-700+ text on white); status/band never conveyed by colour alone; no `any`; no unused imports; each component ≤ 120 lines (split helpers if longer); docstring comment on each exported component; no inline `style` except bar widths.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Then run backend (`REPO_BACKEND=memory uvicorn app.main:app --port 8000` from `backend/`) and frontend (`npm run dev`), call `POST /api/demo/reset`, open `/orders`, click an order, and report what you saw for: RS-1042 (Priya), RS-1077 (Rahul), a CANCELLED order. Confirm that "Approve COD" then shows a new timeline event. If you cannot run a browser, say "NOT visually verified" explicitly.
Commits: `feat: order detail cards`, `feat: order timeline and actions`.
