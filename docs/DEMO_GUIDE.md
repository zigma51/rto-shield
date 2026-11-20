# Live App Demo Guide

Use headphones for voice calls (steps 3, 5, and 6) to avoid microphone echo, and open the app over `https://` on Cloud Run (or `http://localhost:5173` locally) so the browser allows microphone access.

## 1. Overview
1. Open the app root (`/`). Confirm the sidebar shows **Overview**, **Orders**, **NDR**, **Policies**, **Impact**, and **Voice lab**.
2. Inspect the five KPI tiles (**COD orders**, **Awaiting action**, **Ready to ship**, **Prepaid conversions**, **Open NDR**), the **Risk mix** stacked bar, and the **Needs attention** queue.
- **Expected result:** Live counts load from the backend (polled every 2 seconds) and **Needs attention** lists orders in `AWAITING_CALL`, `HELD_FOR_REVIEW`, `NDR`, and `AWAITING_CONFIRMATION` with an **Open** link on each row.

## 2. Reset demo
1. In the top bar, click **Reset demo**.
2. In the **Reset demo data?** dialog, click **Reset demo**.
- **Expected result:** Top-bar status shows `Demo reset · 32 orders`. Seeded hero orders `RS-1042` (Priya Deshmukh, `HIGH`, `AWAITING_CALL`) and `RS-1077` (Rahul Verma, `MEDIUM`, `OUT_FOR_DELIVERY`) are restored. (To spawn fresh hero orders at any time, use **New order** -> **Priya (hero)** or **Rahul (NDR hero)**.)

## 3. Priya order page and the AI call (Hindi)
1. From **Overview** (or **Orders**), click **Open** on Priya Deshmukh (`RS-1042`, `KC-88231`).
2. Check **Address** (incomplete: missing flat and building) and **Risk** (`HIGH`, score `0.72`, with human-readable reasons).
3. In **Customer contact** -> **AI call**, keep **Language** set to **Hindi** and click **Start AI call**.
4. Speak as Priya: confirm you want the order, give a flat and building (for example, "Flat 402, Sai Krupa Heights, Kothrud, Pune 411038"), confirm when the agent reads the full address back, and agree to pay online with the offered discount. Click **Hang up** when finished (or let the agent call `end_call`).
- **Expected result:** Status moves through `Connecting…`, `Live — listening`, and `Agent speaking` with live transcripts. The **Timeline** appends `CALL_STARTED`, `INTENT_CONFIRMED`, `ADDRESS_UPDATED` (status becomes `CORRECTED`), `OFFER_SENT`, `PAYMENT_LINK_CREATED`, and `CALL_ENDED` with a post-call summary. The order stays `AWAITING_CALL` after the address and intent steps and becomes `READY_TO_SHIP` only after the payment callback (step 4). Payment stays `Link sent` — not `Paid`.

### 3b. Medium-risk customer chat (address readback)
1. Open any `MEDIUM` order and click **Open customer chat (demo)**.
2. Send `"haan bhej do, but flat no. B-204 hai"`.
3. Reply `"YES"` when the agent reads back the updated address.
- **Expected result:** The first reply gets the address read back; replying `"YES"` confirms the address and the order together.

## 4. Payment link and callback
1. On Priya's order page, inspect the **Payment** card: **Status** is `Link sent`, and the card states `Payment is confirmed only by the payment provider callback.`
2. Click **Open test payment page** to open `/pay/<link_id>` in a new tab.
3. On the simulated payment page (marked `SIMULATED payment — no real money is charged.`), click **Pay ₹1399 (simulated)** (or the discounted amount shown).
4. Return to Priya's order page and wait up to 2 seconds for the next poll.
- **Expected result:** The signed `/webhooks/payment` callback logs `PAYMENT_CALLBACK`, `PAYMENT_CONFIRMED`, and `READY_TO_SHIP`. **Payment** flips to `Paid`, and the order state changes to `READY_TO_SHIP`.

## 5. Guardrail test (unapproved discount or skipped readback)
1. During Priya's **Start AI call** (or via **Open customer chat (demo)** on any `HIGH` order), ask for a discount the merchant did not approve (for example, "Give me ₹500 off" or a 50% discount).
2. Alternatively, trigger an unapproved `offer_id` via `POST /api/tools/send_prepaid_offer` or skip address readback on `update_address`.
- **Expected result:** The agent can only offer policy-approved IDs (`PREPAID50`, `PREPAID100`, `PARTIAL199`). Any tool call with an unapproved offer ID or `customer_confirmed_readback: false` is refused by `tools/executor.py`, logs a `POLICY_BLOCKED` event on the **Timeline** (`actor: policy-engine`), and returns a plain-language refusal to the model without mutating the order.

## 6. Rahul courier simulator -> NDR -> recovery call
1. Trigger a simulated `NDR` on Rahul Verma (`RS-1077`): open the **Courier simulator** card on the `RS-1077` order page and click **Out for delivery** then **NDR** (or use the **NDR** page row).
2. Open **Orders** -> `RS-1077` (Rahul Verma). Confirm state is `NDR` and **Timeline** shows `NDR_RECEIVED` tagged `Courier-reported` and `Simulated`.
3. In **Customer contact** -> **Recovery call**, choose **Hindi** (or **English**) and click **Start recovery call** (or click **Open customer chat (demo)** and reply `"Courier nahi aaya, call bhi nahi aaya, kal 5 baje bhej do"`).
4. Tell the agent the courier did not visit or call, and ask for delivery tomorrow at 5 PM.
- **Expected result:** The **Timeline** records `NDR_STATEMENT_RECORDED` (`Customer-reported`), `DISPUTE_FILED` ("Attempt disputed (customer-reported)"), and `REATTEMPT_REQUESTED` with the requested slot.

## 7. NDR page
1. Click **NDR** in the sidebar to open **Failed deliveries (NDR)**.
2. Review the summary chips (**Open**, **Disputed**, **Reattempt booked**, **Early return**) and the table row for `RS-1077` (plus seeded open NDR cases `RS-1025`, `RS-1026`, `RS-1027`).
3. On an open NDR row with no customer statement (such as `RS-1025`), click **Simulate: out for delivery**, wait for the row to update, then click **Simulate 2nd NDR**.
- **Expected result:** `RS-1077` shows the customer statement tagged `Customer-reported`, dispute ID `DSP-RS-1077`, and label `Attempt disputed / customer-reported`. For `RS-1025`, the second NDR with no customer statement triggers `EARLY_RTO_REQUESTED` and moves the order to `RTO_INITIATED` (`Early return requested`).

## 8. Policies and Impact pages
1. Click **Policies** in the sidebar. Review risk thresholds (`0.35`, `0.60`, `0.85`), allowed COD bands, prepaid offers, and **NDR rules**. Toggle a setting or adjust a threshold, then click **Save policy** (use **Reset to saved** to discard unsaved edits).
2. Click **Impact** in the sidebar to open **Impact (simulated)**.
- **Expected result:** **Policies** displays `Saved. New orders use this policy.` and persists the updated `MerchantPolicy`. **Impact (simulated)** displays the disclaimer banner (`Assumptions, not measured results. Pilots with merchants will measure this for real.`), the **Return rate: without vs with RTO Shield** chart, and the **BigQuery ML holdout (synthetic data)** card with `Holdout ROC AUC`.
