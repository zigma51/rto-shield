# 04 — DEMO SCRIPT & JUDGING MAP

Assume a ~5-minute jury slot. Check with organisers on Day 1 and scale. Roles: **Presenter** (P4, founder story), **Driver** (P1 at the laptop), **Priya/Rahul voice** (P2 on second laptop with headphones, or on the same laptop with a headset), **Backup** (P3: backup video ready, watches the timeline).

## Pre-flight (T−10 min)
- Deployed URL open, logged in, zoom 110%. `Reset demo` clicked. RS-1042 shows HIGH.
- Headphones on the caller. Mic permission already granted in browser. Hotspot on standby.
- Backup video open in a paused tab.

## Run of show
| Time | Who | What's on screen | Say (short) |
|---|---|---|---|
| 0:00–0:40 | Presenter | Title slide → one problem slide | "COD RTO is ~26% vs <2% for prepaid (Shipway FY25). Each RTO burns reverse freight and locks inventory. Tools exist for checkout, WhatsApp, NDR — but nothing connects them on one order. We built that layer." |
| 0:40–1:10 | Driver | Overview → Orders → open **RS-1042** | "A new COD order from Priya. Risk 0.7x — HIGH. Why? BigQuery ML plus transparent rules: first order, no flat number or building, high-RTO pin tier. Notice each step's actor chip — Gemini Flash parsed the address, BigQuery ML scored it." |
| 1:10–2:40 | Driver + P2 | **Call customer** → live call drawer | Let the call run in Hindi: disclosure → confirm order → asks *only* for flat/building → reads address back → offers ₹50 prepaid → SMS lands on phone mock. Presenter narrates one line: "Gemini Live is calling our typed tools; every action lands on the timeline." |
| 2:40–3:05 | P2 | Phone mock → test payment page → Pay | "State hasn't changed yet — Gemini proposed it, but only the payment provider's callback can mark it paid." → Timeline: PAYMENT_CONFIRMED → **READY_TO_SHIP**. |
| 3:05–3:20 | Driver | Show POLICY_BLOCKED event (pre-triggered or ask agent for ₹100 discount on the call) | "Guardrails fire visibly: the agent can't invent a discount the merchant didn't approve." |
| 3:20–4:20 | Driver + P2 | RS-1077 → Simulate courier → **NDR: customer unavailable** → Recovery call (or WhatsApp-sim if short on time) | Rahul: "Koi aaya hi nahi, kal shaam 6 baje ke baad aa jaao." → NDR_STATEMENT_RECORDED (customer-reported) → DISPUTE_FILED → REATTEMPT_REQUESTED. "Customer statements are labelled as reported, not proof." |
| 4:20–4:45 | Driver | Impact page | "On 20k synthetic orders: model AUC, RTO by band, simulated holdout. Clearly labelled — pilots with 3–5 D2C brands will measure this for real." |
| 4:45–5:00 | Presenter | MVP-vs-target architecture slide | "Built tonight on Cloud Run, Firestore, BigQuery ML, Gemini 3.8 Live and Flash. Next: design-partner pilots." |

**If the live call fails at any point:** say "Let me show you the recorded run from 2 a.m." and play the backup video from the same timestamp. Don't debug in front of judges.

## Judging criteria → evidence
| Criterion | What proves it |
|---|---|
| Founder profile | 20-second team intro: why you four, domain proximity (D2C/logistics/ops/AI), what you shipped in 24h; owner per area. |
| Product potential | A working end-to-end loop on a live URL; one order memory across checkout→call→payment→courier; merchant controls. |
| Market viability | Your deck's ICP (mid-market D2C, 10k–50k COD/month), pricing (₹15–30k platform + ₹2–4/order), honest ROI math (₹130 avoided cost/RTO), competition map. |
| Technical architecture | MVP diagram + target diagram; contracts; guardrail design ("Gemini proposes, typed tools decide"); idempotent signed webhooks; source-labelled audit trail. |
| Use of Google AI | Gemini 3.8 Live (voice + function calling), Gemini 3.8 Flash (structured extraction/classification/summaries), BigQuery ML with explainability, AI Studio prompt evals, Antigravity build with Agent Skills (our guardrails skill + Google's Live API skill) and the Data Agent Kit for BigQuery, Cloud Run/Firestore/BigQuery/Secret Manager. Actor chips show it on every step. |

## Likely jury questions — prepared answers
1. **"Isn't this just GoKwik/Shiprocket?"** — They own checkout or shipping. We sit across both on one order memory and continue after checkout into calls, payment and NDR; checkout-agnostic for custom stacks.
2. **"How do you know the model works on real data?"** — We don't yet; it's trained on synthetic data and labelled so. Pilot plan: baseline + holdout per merchant; rules handle cold start.
3. **"Calling costs?"** — WhatsApp first; voice only for HIGH where expected avoided cost (~₹130) beats call cost (~₹6/min); budget caps per merchant.
4. **"Regulation (TRAI/DLT, AI disclosure, consent)?"** — Disclosure line enforced in prompt; consent & quiet hours in policy; DLT/telecom review before production (on our risk slide).
5. **"What if the customer lies about the courier?"** — Stored as customer-reported, never as proof; dispute is a request, courier evidence decides.
6. **"Why Gemini Live vs a voice-bot vendor?"** — Native Hindi/Hinglish speech-to-speech with function calling in one model; vendors give voice, we add risk, policy and courier context.
7. **"What did you build vs plan?"** — Point at MVP-vs-target slide. Be precise.
8. **"Fairness — are you blocking poor customers?"** — No blanket COD blocks; never cancel on one weak signal; VERY_HIGH goes to merchant review; prepaid is an offer, not a requirement.

## Fixes to the application deck before presenting
- Model names: your deck says "Gemini 3.8 Live / Flash" (correct, current) and "Gemini 4 Argon & Carbon" for development — fine. Note Gemini 4 Hydrogen (released 12 Nov 2026) succeeds 3.8 Flash; if asked, say you pinned 3.8 Flash for stability and can switch by env var.
- Deck says Marathi demo: only keep it if you tested it.
- Keep Arata/Pilgrim explicitly labelled "prospect examples" (as the deck already does) — juries ask whether you've spoken to them; have an honest answer ready.
