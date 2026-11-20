# W2-CHAT (C3a) — Customer-facing chat screen that mimics a WhatsApp conversation (Nelson, branch `feat/customer-chat`, fast model, medium effort, ~1.5 h)
Frontend only. A simulated customer phone screen at `/customer/:id` where the demo "customer" reads the merchant's messages and replies. It is NOT WhatsApp and must say so on screen. It talks to the existing endpoint `POST /api/orders/{id}/messages` (built by `feat/whatsapp-sim`; until that branch is merged the endpoint answers 501 — the UI must handle that gracefully) and reads the conversation from `GET /api/orders/{id}` (`interactions`).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b (accessibility), `frontend/src/lib/{api.ts,types.ts,usePoll.ts,format.ts}`, `frontend/src/App.tsx`, `frontend/src/components/{Layout,ErrorNote,SimulatedTag}.tsx`, `frontend/src/components/CallPanelSlot.tsx`, `frontend/src/pages/OrderDetail.tsx`.

## Allowed paths
NEW: `frontend/src/pages/CustomerChat.tsx`, `frontend/src/components/chat/ChatBubble.tsx`, `frontend/src/components/chat/ChatComposer.tsx`, `frontend/src/components/chat/QuickReplies.tsx`, `frontend/src/lib/chat.ts` (each begins `// OWNER: B`).
EDIT (only the stated change): `frontend/src/App.tsx` (routing, §1) and `frontend/src/components/CallPanelSlot.tsx` (add the link, §6).
Do NOT edit `types.ts`, `api.ts`, `Layout.tsx`, `package.json`, backend files, or anything else. No new dependencies.

## 1. Route (App.tsx)
The customer screen must NOT show the merchant dashboard layout. Restructure routing so that `/customer/:id` renders `<CustomerChat />` with no `Layout`, and every other path still renders inside `Layout` exactly as today:
```tsx
<Routes>
  <Route path="/customer/:id" element={<CustomerChat />} />
  <Route path="*" element={<Layout><Routes>{/* all existing routes unchanged */}</Routes></Layout>} />
</Routes>
```
Keep all existing routes and imports intact (add only the `CustomerChat` import).

## 2. Data (`lib/chat.ts` and the page)
- `usePoll(() => api.getOrder(id), 2000, [id])`; the chat messages = transcript of the newest interaction with `channel === 'WHATSAPP_SIM'` (sort by `started_at`, take the last). Show only transcript items that have a string `text` and `role` of `agent` or `customer` (ignore items with `role: 'system'` or without `text`).
- `lib/chat.ts` exports: `latestChat(interactions: Interaction[]): Interaction | null`, `visibleMessages(i: Interaction | null): TranscriptLine[]`, `splitLinks(text: string): Array<{ kind: 'text' | 'pay'; value: string }>` (a URL is a `pay` link only if its path starts with `/pay/`; render it as a button, never as raw text; everything else stays text — never render HTML), and `quickRepliesFor(order: Order): string[]`.
- `quickRepliesFor`: state `AWAITING_CONFIRMATION` or `AWAITING_CALL` → `['YES, confirm my order', 'Pay online', 'Cash on delivery', 'Cancel my order', 'Talk to a person']` (omit `'Pay online'` when `payment.mode === 'PREPAID'`; omit `'Cash on delivery'` when `risk?.band === 'VERY_HIGH'`); state `NDR` → `['Courier did not come', 'Please deliver tomorrow evening', 'Talk to a person']`; any other state → `[]`.
- Sending: `api.sendMessage(id, text)`; while pending show a typing indicator ("Assistant is typing…", `role="status"`); on success call `refresh()` from `usePoll`; on failure show a red-free text error bubble "Message could not be sent. Please try again." with a Retry button; if the error is `ApiError` with status 501, show "The assistant is not available yet." instead. Optimistically show the customer's message immediately (local state) and remove it once the poll returns it (match on text + `role='customer'`, ignore timestamps).

## 3. Screen layout (`CustomerChat.tsx`)
- Centered phone frame: `mx-auto max-w-sm h-[100dvh] sm:h-[700px] sm:rounded-3xl sm:border`, three rows (header, scroll area, footer). Background of the message area is a soft neutral (`bg-stone-100`); do NOT copy WhatsApp's logo, wallpaper, green brand colours, or any trademarked artwork — use a teal/neutral palette with the app's own look.
- **Header**: avatar circle with the merchant initials, merchant name (from `order.merchant_id` mapped: `kesar-demo` → "Kesar & Co. Ayurveda", otherwise the id), subtitle "AI assistant · simulated chat", and a small `SimulatedTag`. A visible one-line banner below the header: "Demo simulation — not real WhatsApp. Messages stay inside this demo."
- **Order summary strip** under the banner (collapsible `<details>`): order number (`merchant_order_id`), item names, total via `inr()`, payment status text, order state text.
- **Messages area**: `<div role="log" aria-live="polite" aria-label="Conversation">`; agent bubbles left, customer bubbles right; each bubble shows the text, a tiny time via `<time>`, and for customer bubbles a "Sent" text. Pay links (`splitLinks`) render as a `<a href target="_blank" rel="noreferrer">` styled as a button labelled "Pay now (test payment page)". Auto-scroll to the bottom on new messages, but only if the user is already near the bottom. Empty chat state: centered text "No messages yet. The assistant writes first for medium-risk orders, or you can say hello below."
- **Quick replies** row above the composer (`QuickReplies`): horizontal wrap of real `<button type="button">`s; clicking sends that text. Hidden when empty.
- **Composer** (`ChatComposer`): `<form>` with a visible-label-equivalent `<label className="sr-only">Type a message</label>`, a text `<input maxLength={500}>`, and a `Send` button (disabled when empty or pending). Enter submits. After sending, the input is cleared and keeps focus.
- If the order does not exist (`ApiError` 404): full-screen friendly message "We couldn't find this order." with a link to `/orders`.
- If `order.state` is `CANCELLED`: show a notice row "This order has been cancelled." and hide the composer.

## 4. Accessibility and quality
Semantic landmarks (`<header>`, `<main>`, `<footer>` inside the frame); every control keyboard reachable with visible focus; AA contrast (text on bubbles at least slate-800 on light backgrounds or white on a dark enough teal-700); status is never colour-only; new messages announced through the `role="log"` region; reduced motion respected (`motion-safe:` for any animation, including the typing dots); no `any`; each file ≤ 150 lines; one-line docstring comment on every exported function/component; no inline `style`.

## 5. Behaviour check against the backend contract
Do not invent fields. Message sending uses exactly `api.sendMessage(order_id, text)`; the response (`reply_text`, `actions_taken`, `interaction_id`) can be ignored apart from triggering a refresh, because the transcript is re-read from `getOrder`.

## 6. Dashboard link (`CallPanelSlot.tsx`)
Add one `<a href={`/customer/${order.order_id}`} target="_blank" rel="noreferrer">` styled as a secondary button, labelled "Open customer chat (demo)", inside the existing card. Do not change anything else in that file.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Then run the backend (`REPO_BACKEND=memory`, from `backend/`: `python -m uvicorn app.main:app --port 8000`) and the frontend (`npm run dev`), reset the demo (`curl -X POST localhost:8000/api/demo/reset`), open `/customer/<a MEDIUM AWAITING_CONFIRMATION order id>`. If `feat/whatsapp-sim` is not merged yet the send action will show the 501 message — report exactly what you saw. If it is merged, send "YES, confirm my order" and report the reply and the new order state on `/orders/<id>`. If you cannot open a browser say "NOT visually verified".
Commits: `feat: customer chat screen`, `feat: chat quick replies and routing`.
