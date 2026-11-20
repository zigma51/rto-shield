# C — Frontend prompts (P3). One Antigravity conversation each.
Always start with: "Read AGENTS.md and docs/02_CONTRACTS.md first. Contracts are law. Use src/lib/types.ts and src/lib/api.ts; do not invent fields."

## Visual direction (applies to all C prompts)
Merchant ops console, calm and dense, built for a projector: light theme, white cards on slate-50, one accent (deep teal `#0f766e`) and risk colours LOW green-600, MEDIUM amber-500, HIGH orange-600, VERY_HIGH red-600. Inter / system font, 14px base, numbers in tabular-nums. Every card that shows data has a small source label. Text must be readable from the back of a room: page titles 24px, KPIs 32px.
Accessibility (10% of score with UX — part of every C acceptance): semantic landmarks (`nav`, `main`, `header`); all icon buttons have `aria-label`; full keyboard path through Orders → Order Detail → Call customer → Hang up; visible focus ring (`focus-visible:ring-2 ring-teal-700`); WCAG AA contrast (check amber text on white — use amber-700 for text); badges always include text + icon, never colour alone; live call transcript region `aria-live="polite"` (it doubles as captions); timeline is an ordered list; respects `prefers-reduced-motion`. Customer-facing surfaces (test pay page, WhatsApp-sim) show Hindi + English labels.
Reusable components: `RiskBadge`, `StateBadge`, `SourceChip` (system_observed grey, customer_reported blue, courier_reported purple, merchant_action slate, model_inferred teal), `ActorChip` (small sparkle icon + actor text, e.g. "gemini-3.8-live"; no Google logos), `SimulatedTag` ("simulated" dashed outline), `Money` (₹1,499 Indian grouping via `toLocaleString('en-IN')`).

---
## C1 — Shell, Overview, Orders list (H1–H5)
1. Sidebar layout (from P0) + top bar with merchant name, "Reset demo" button (calls `/api/demo/reset`, confirm dialog in-page, not `window.confirm`) and "New order ▾" menu (Priya hero / Rahul NDR hero / Random) calling `/api/demo/new-order` then navigating to the order.
2. Overview `/`: KPI tiles from `/api/metrics/overview` (COD orders, awaiting action, ready to ship, prepaid conversions, open NDR); band mix bar (recharts horizontal stacked bar); "Needs attention" list (AWAITING_CALL, HELD_FOR_REVIEW, NDR) with primary action button per row. Poll 2 s.
3. Orders `/orders`: table — Order, Customer, Value, Payment (mode+status), Risk (badge + score), State, Next action, Updated (relative). Filters: band, state chips. Row click → detail. New rows briefly highlight.
Works against memory backend with stub/seed data.

## C2 — Order Detail page (H6–H10) — the most important screen
Layout 3 columns on ≥1280px:
- **Left (order card)**: customer, items, value, payment block (mode, status, link if any), address block showing extracted fields with missing ones in red dashed "missing" pills and issues (e.g. PINCODE_CITY_MISMATCH), before/after diff when CORRECTED.
- **Middle (risk + actions)**: big score dial or bar with band; "Why this score" list of reasons with weight bars; method chip ("BigQuery ML + rules" / "Rules only (cold start)"); merchant action buttons by state (Call customer, Recovery call, Send WhatsApp, Approve COD, Hold, Cancel, Dispatch, Simulate courier ▾ [Out for delivery, NDR: customer unavailable, NDR: address not found, Delivered], Fast-forward: no reply). Next-action hint banner.
- **Right (timeline)**: vertical timeline of events newest at bottom, auto-scroll; each item: time, title, SourceChip, ActorChip, SimulatedTag, expandable detail JSON rendered as key-values; POLICY_BLOCKED items styled with a shield icon in amber ("Guardrail"). Poll 2 s.
Mount slot for the call panel (C3) and chat panel (C4) as a slide-over drawer from the right.

## C3 — Call panel + customer phone mock (H10–H12)
Uses `useOrderCall` from B2.
1. Drawer "Live call · Gemini 3.8 Live": status pill, timer, language pill, agent/customer live transcript bubbles (interim text greyed), mic level, Hang up button, tool activity feed (each tool call → pending → ✓ ok / ⛔ blocked with message).
2. "Customer phone" mock card (phone-shaped frame) beside it: shows incoming SMS/WhatsApp with payment link when OFFER_SENT appears on timeline; tapping it opens `/pay/{link_id}` in a new tab (the teammate playing Priya clicks it).
3. Banner inside drawer: "Browser call for demo · production uses telephony bridge". Headphones icon hint.

## C4 — WhatsApp-sim panel, NDR page, Policies, Impact (H12–H16)
1. WhatsApp-sim drawer: WhatsApp-like green bubbles but labelled "Simulated WhatsApp channel" (no WhatsApp logo); input box to type as the customer; shows `actions_taken` chips under the bot reply.
2. `/ndr`: table of NDR cases: order, attempts (reason chips), customer statement (customer-reported tag), dispute, reattempt slot, early-RTO status; actions: Recovery call, Simulate 2nd NDR, Fast-forward.
3. `/policies`: form for MerchantPolicy: thresholds as 3 sliders with live preview of band ranges, allowed COD bands checkboxes, offers table (read-only OK), contact limits, quiet hours, early-RTO toggle + attempts, disclosure text. Save → PUT. Note "Merchant stays in control".
4. `/impact`: render `/api/metrics/impact`: KPI tiles and charts exactly as the JSON describes; every tile shows its `label` tag (e.g. "simulated on 20k synthetic orders", "BigQuery ML holdout AUC"). Include a "Model" card: model type, AUC, top features bar chart.
Acceptance: no console errors, all pages usable on 1366×768 projector resolution, nothing says "real customers".
