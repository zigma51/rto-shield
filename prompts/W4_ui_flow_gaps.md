# W4-UI-GAPS — Close the dead ends in the merchant UI (branch `feat/ui-flow-gaps`, strongest model, medium effort, ~1.5 h)
Frontend only. Audit of main found flows that cannot be completed from the UI. Fix exactly these, nothing else.

## Findings (verified on main)
1. **No way to start the NDR story from the app.** `api.simCourier` is used only inside `NdrTable`, which lists orders that ALREADY have an `ndr_case`. The seeded hero order RS-1077 (state `OUT_FOR_DELIVERY`, no case) cannot be pushed to NDR from any page, and no order can be moved shipped → out for delivery → delivered.
2. **`NdrTable` has a permanently disabled button "Recovery call (coming next)"** although the call panel now exists on the order page.
3. **`OrderActions` shows 5 buttons and usually 3–4 are greyed out** with explanatory text under each. It reads as broken.
4. The NDR page empty state says "Use Simulate on an order", but no such control exists on the order page.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §7b, `frontend/src/pages/OrderDetail.tsx`, `frontend/src/components/{OrderActions,NdrTable,PaymentCard}.tsx`, `frontend/src/lib/{api.ts,types.ts}` (`api.simCourier(order_id, status, ndr_reason?)` already exists; `CourierStatus`, `NdrReason` types exist), `backend/app/routers/demo.py::sim_courier` and `backend/app/services/courier.py` (allowed transitions: SHIPPED from READY_TO_SHIP; OUT_FOR_DELIVERY from SHIPPED or NDR; NDR from OUT_FOR_DELIVERY; DELIVERED from OUT_FOR_DELIVERY; RTO_INITIATED from OUT_FOR_DELIVERY or NDR).

## Allowed paths
`frontend/src/components/OrderActions.tsx`, `frontend/src/components/NdrTable.tsx`, `frontend/src/pages/OrderDetail.tsx` (only to mount the new card and refresh), `frontend/src/pages/Ndr.tsx` (only the empty-state text), new `frontend/src/components/CourierSimCard.tsx` (first line `// OWNER: B`). Do NOT touch `components/call/**`, `CallPanelSlot.tsx`, `voice/**`, `api.ts`, `types.ts`, `package.json`, or any backend file. No new dependencies.

## 1. New `CourierSimCard` (`{ order: Order; onChanged: () => void }`)
A card titled "Courier simulator (demo)" with a `SimulatedTag`, rendered by `OrderDetail` in the left column right after `<OrderActions>`. It renders ONLY when the order state is one of `SHIPPED`, `OUT_FOR_DELIVERY`, `NDR`; otherwise return `null`.
Buttons by state (real `<button type="button">`, visible focus ring, per-card `busy`; call `api.simCourier`, then `onChanged()`):
- `SHIPPED`: "Out for delivery" → `OUT_FOR_DELIVERY`.
- `OUT_FOR_DELIVERY`: a labelled `<select>` "Failure reason" (options: Customer unavailable `CUSTOMER_UNAVAILABLE`, Address not found `ADDRESS_NOT_FOUND`, Customer refused `CUSTOMER_REFUSED`, Phone unreachable `PHONE_UNREACHABLE`, COD cash not ready `COD_NOT_READY`; default Customer unavailable), a primary button "Delivery failed (NDR)" → `NDR` with the selected reason, and a secondary "Delivered" → `DELIVERED`.
- `NDR`: "Out for delivery (reattempt)" → `OUT_FOR_DELIVERY`, and a secondary "Return to origin" → `RTO_INITIATED`.
Under the buttons, a one-line hint per state in plain words ("Simulates what the courier would report. Nothing is sent to a real courier."). Success text in an `aria-live="polite"` region ("Courier event applied: …"); on failure show `<ErrorNote>` (a 409 means "not allowed from this state"; show the server message).
In `OrderDetail.tsx` pass `onChanged={refresh}` (the refresh function that `usePoll` already returns; read how the page uses it for the action handler).

## 2. `OrderActions`: show only what applies
Keep the same five actions, labels, confirm dialogs and `disabledReason` logic, but render ONLY the actions whose `disabledReason` is `null`. Remove the grey disabled buttons and the per-button reason lines. If no action applies show one muted sentence: "No merchant actions are available while the order is {stateWords}." (use the existing state label helper or a simple `state.replaceAll('_',' ').toLowerCase()`). `busy` still disables the visible buttons. Keep `aria-live` feedback and `ErrorNote`.

## 3. `NdrTable`: working recovery action
Replace the disabled "Recovery call (coming next)" button with a router `<Link to={`/orders/${order.order_id}`}>` styled like the other row buttons, label "Recovery call". Add a `title`/visible hint "Opens the order, where the AI call starts". Keep the two simulate buttons and their enablement rules.
In `Ndr.tsx` change the empty-state text to: "No failed deliveries yet. Open an order that is out for delivery and use the courier simulator to create one."

## 4. Quality (checked by reviewer)
Semantic HTML, labelled controls, keyboard operable, visible focus, contrast AA, state never conveyed by colour alone, no `any`, no unused imports, each file ≤ 150 lines, first-line doc comment on each exported component, no inline `style`.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build
```
Then run the backend (`REPO_BACKEND=memory uvicorn app.main:app --port 8000` from `backend/`) and `npm run dev`, call `POST /api/demo/reset`, and report what you saw: (a) open `/orders/RS-1077`: the courier simulator is visible and "Delivery failed (NDR)" moves the order to NDR; the page then shows the NDR case; (b) in NDR state the card offers reattempt and return to origin; (c) `/orders/RS-1042` shows only applicable merchant actions, no grey buttons; (d) `/ndr` "Recovery call" opens the order page. If you cannot run a browser, write "NOT visually verified".
Commits: `feat: courier simulator card`, `fix: hide inapplicable order actions`, `fix: ndr recovery call link`.
