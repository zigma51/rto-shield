---
name: rto-shield-guardrails
description: Enforce RTO Shield AI's action guardrails and audit rules. Use whenever creating or editing tools/executor.py, services/policy.py, services/payments.py, routers/webhooks.py, routers/tools.py, services/voice.py, services/whatsapp.py, or any code that changes an order's state, payment, address, intent or NDR case.
---

# RTO Shield guardrails

Principle: **Gemini proposes; typed tools, merchant policy and the audit trail decide.**

## Checklist — verify every item before finishing
1. **Single writer.** Customer-facing actions change an order ONLY via `tools/executor.py::execute`. Voice, WhatsApp-sim and dashboard buttons all call it. No router or service mutates `order.payment`, `order.address`, `order.intent_status` or `order.ndr_case` directly (exception: payment webhook, rule 3).
2. **Policy first.** `execute` calls `services/policy.py` checks before any write. A refusal returns `ToolResult(ok=False, policy_blocked=True, block_reason=..., message_for_agent=...)` AND appends a `POLICY_BLOCKED` timeline event (actor `policy-engine`, detail `{tool, reason}`).
3. **Paid only by callback.** `payment.status = "PAID"` appears in exactly one place: the `/webhooks/payment` handler after HMAC verification + idempotency. grep for `"PAID"` to prove it. A model or customer saying "I paid" never changes payment state.
4. **Readback before address write.** `update_address` is refused unless `customer_confirmed_readback is True` (when `policy.require_address_readback`). Pincode must be 6 digits and in `data/pincodes.json`; pincode–city mismatch is refused.
5. **Offers from policy only.** `send_prepaid_offer.offer_id` must exist in `policy.offers` and the order band must be ≥ `offer.min_band`. Never compute an ad-hoc discount.
6. **COD gate.** `keep_cod` is refused when the band is not in `policy.allow_cod_bands`. `COD_APPROVED` is set only by `policy.apply_ready_rule`.
7. **Labels.** Customer statements → `source="customer_reported"`. Courier events → `source="courier_reported"`. Simulator output → `simulated=True`. Actor is the model or system that acted (`gemini-3.8-live`, `gemini-3.8-flash`, `bigquery-ml`, `rules-engine`, `policy-engine`, `merchant`, `courier-sim`, `payment-sim`).
8. **NDR honesty.** A customer saying the courier never came creates a dispute *request* labelled "Attempt disputed / customer-reported" — never a fact. Early-RTO only if `early_rto_enabled`, `attempt_count >= early_rto_after_attempts` and no customer statement since the last attempt.
9. **Never cancel silently.** VERY_HIGH → `HELD_FOR_REVIEW`. Only `confirm_intent(false)` or a merchant `CANCEL` action produces `CANCELLED`.
10. **Webhooks.** HMAC-SHA256 over the raw body, `hmac.compare_digest`, idempotency by `event_id` (Firestore transaction). Duplicates → 200 + `DUPLICATE_IGNORED` event.
11. **Ready rule after every success.** Call `policy.apply_ready_rule` after each successful tool and payment callback.
12. **Prompts.** Voice/chat system instructions must contain the policy disclosure line, the allowed offer ids only, and the rules: never claim payment received, never invent ETA/rider location/discounts.

## Required tests (keep green)
- offer sent → state not READY until payment callback → READY_TO_SHIP
- update_address without readback → POLICY_BLOCKED
- PREPAID100 on a MEDIUM order → POLICY_BLOCKED
- keep_cod with band not allowed → POLICY_BLOCKED
- duplicate webhook event → duplicate:true, no second order
