# W1-SEED (D4) — Pincodes, customer history, seed orders (Suraj, branch `feat/seed-data`, fast model, ~1 h)
Runs in parallel with `feat/ingest` (use a git worktree).

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md`, `docs/02_CONTRACTS.md` §1, §2, §4, §8, and `backend/app/models.py`.

## Allowed paths
`backend/app/data/pincodes.json`, `backend/app/data/seed_orders.json`, `backend/app/data/customer_history.json`, `ml/validate_seed.py` (new), `ml/make_seed.py` (new).
Generate seed data with a script (`ml/make_seed.py`), not by hand-typing JSON.

## 1. `pincodes.json`
Object keyed by 6-digit pincode string → `{"city": str, "state": str, "rto_tier": 0|1|2}`. ~120 entries. Use only pincodes you are confident are real; include at minimum:
411001, 411038, 411014, 411045 (Pune, Maharashtra, tier 0) · 400050, 400053, 400070, 400097 (Mumbai, tier 0) · 440010, 440012 (Nagpur, tier 1) · 110024, 110059, 110092 (Delhi, tier 0/1) · 560034, 560076 (Bengaluru, tier 0) · 500032 (Hyderabad, 0) · 302001, 302017 (Jaipur, 1) · 226010, 226016 (Lucknow, 1) · 800001, 800020 (Patna, 2) · 452001, 452010 (Indore, 1) · 682016 (Kochi, 0) · 845401 (Motihari, Bihar, 2) · 284001 (Jhansi, UP, 2) · 341001 (Nagaur, Rajasthan, 2) · 822101 (Daltonganj, Jharkhand, 2).
Tier meaning: 0 = low historical RTO, 1 = medium, 2 = high (synthetic, for demo).

## 2. `customer_history.json`
`{ "<phone>": {"prior_orders": int, "prior_rto": int} }`. Phones `+919800000003` … `+919800000014`: mix of loyal (5–12 orders, 0 RTO), risky (1–3 orders, 1–2 RTO). Priya `+919800000001` and Rahul `+919800000002` are NOT in it (first-time customers).

## 3. `seed_orders.json` — exact top-level shape
```json
{ "orders": [ <Order>, ... ], "events": [ <TimelineEvent>, ... ] }
```
Each Order must pass `Order.model_validate`; each event `TimelineEvent.model_validate`. Order ids `RS-1001` … `RS-1032` except the heroes use **RS-1042** (Priya) and **RS-1077** (Rahul). All `simulated: true`, `merchant_id: "kesar-demo"`, phones `+9198000000xx` (fictional), `created_at` spread over the last 48 hours (relative to script run time, ISO with Z).

Distribution (30 non-hero orders):
| count | state | band | payment | notes |
|---|---|---|---|---|
| 4 | DELIVERED | LOW | COD (COD_APPROVED) or PREPAID (PAID) | full addresses |
| 3 | SHIPPED | LOW | mixed | courier_awb set |
| 3 | READY_TO_SHIP | LOW | COD → COD_APPROVED | |
| 8 | AWAITING_CONFIRMATION | MEDIUM | COD PENDING | 4 missing landmark |
| 4 | AWAITING_CALL | HIGH | COD PENDING | missing flat, tier-2 pincodes |
| 2 | HELD_FOR_REVIEW | VERY_HIGH | COD PENDING | prior_rto ≥ 2 |
| 3 | NDR | MEDIUM | COD COD_APPROVED | ndr_case OPEN, 1 attempt, reasons mixed |
| 2 | RTO_INITIATED | HIGH | COD | 2 attempts |
| 1 | CANCELLED | HIGH | COD | intent DECLINED |

Heroes:
- **RS-1042 Priya Deshmukh** `+919800000001`: COD ₹1,499 "Kumkumadi Face Oil 30ml" (sku KUM-OIL-30), raw address "Near Ganesh temple, Kothrud, Pune 411038", parsed: landmark "Ganesh temple", locality "Kothrud", city "Pune", state "Maharashtra", pincode "411038", `missing_fields: ["flat_house", "building"]`, completeness 0.5, address_status NEEDS_REVIEW, state AWAITING_CALL, `is_demo_hero: true`, risk: score 0.72, band HIGH, ml_score 0.70, rules_score 0.75, method "bqml+rules", reasons (exact):
  1. `ADDRESS_MISSING_FLAT` "Flat / house number missing" 0.15
  2. `FIRST_ORDER` "First order from this customer" 0.10
  3. `COD_PAYMENT` "Cash on delivery" 0.20
  4. `ADDRESS_MISSING_BUILDING` "Building / society name missing" 0.08
  next_action "Call customer (HIGH risk)".
- **RS-1077 Rahul Verma** `+919800000002`: COD ₹899 "Aloe Saffron Gel 100g" (ALOE-GEL-100), full Indore address (Flat 302, Shanti Apartments, 14 MG Road, near Regal Square, Indore 452001), address_status VERIFIED, intent CONFIRMED, payment COD_APPROVED, risk 0.41 MEDIUM, state OUT_FOR_DELIVERY, courier_awb "AWB4520017701", `is_demo_hero: true`, attempt_count 0, next_action "Out for delivery".

Events: every order gets a plausible history in order (ORDER_RECEIVED → ADDRESS_ANALYZED → RISK_SCORED → ROUTED → …state-specific events). Use correct `channel`/`source`/`actor` per contracts: merchant ingest = SYSTEM/system_observed/"merchant"; address = SYSTEM/model_inferred/"gemini-3.8-flash"; risk = SYSTEM/model_inferred/"bigquery-ml"; route = SYSTEM/system_observed/"policy-engine"; courier = COURIER/courier_reported/"courier-sim" with simulated true; WhatsApp sends = WHATSAPP_SIM/system_observed/"policy-engine" simulated true. Event ids `ev_seed_<n>`. Timestamps ascending per order, after `created_at`.

## 4. `ml/validate_seed.py`
Loads the three files and, using `sys.path.insert(0, "backend")` + `from app.models import Order, TimelineEvent`, validates every record; asserts both heroes exist, every event's order_id exists, every order's pincode (if set) is in pincodes.json, every risk band matches thresholds 0.35/0.60/0.85. Prints counts per state and band. Exit code 1 on any failure.

## Verify (paste output)
```bash
python ml/make_seed.py
python ml/validate_seed.py
python -c "import json;d=json.load(open('backend/app/data/seed_orders.json'));print(len(d['orders']),len(d['events']))"
```
Commit: `feat: seed data, pincodes and customer history`.
