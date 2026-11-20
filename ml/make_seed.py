# OWNER: A
"""Generate synthetic seed data: pincodes.json, customer_history.json, and seed_orders.json."""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "backend" / "app" / "data"

# ~120 real Indian pincodes with synthetic rto_tier (0=low, 1=medium, 2=high)
PINCODES: dict[str, dict[str, str | int]] = {
    # Required Pune (tier 0)
    "411001": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411038": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411014": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411045": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411004": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411007": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411028": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    "411057": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0},
    # Required Mumbai (tier 0)
    "400050": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400053": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400070": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400097": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400001": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400012": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400028": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400064": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400076": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400101": {"city": "Mumbai", "state": "Maharashtra", "rto_tier": 0},
    # Required Nagpur (tier 1)
    "440010": {"city": "Nagpur", "state": "Maharashtra", "rto_tier": 1},
    "440012": {"city": "Nagpur", "state": "Maharashtra", "rto_tier": 1},
    "440001": {"city": "Nagpur", "state": "Maharashtra", "rto_tier": 1},
    "440022": {"city": "Nagpur", "state": "Maharashtra", "rto_tier": 1},
    # Required Delhi (tier 0/1)
    "110024": {"city": "New Delhi", "state": "Delhi", "rto_tier": 0},
    "110059": {"city": "New Delhi", "state": "Delhi", "rto_tier": 1},
    "110092": {"city": "New Delhi", "state": "Delhi", "rto_tier": 1},
    "110001": {"city": "New Delhi", "state": "Delhi", "rto_tier": 0},
    "110016": {"city": "New Delhi", "state": "Delhi", "rto_tier": 0},
    "110019": {"city": "New Delhi", "state": "Delhi", "rto_tier": 0},
    "110048": {"city": "New Delhi", "state": "Delhi", "rto_tier": 0},
    "110085": {"city": "New Delhi", "state": "Delhi", "rto_tier": 1},
    # Required Bengaluru (tier 0)
    "560034": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560076": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560001": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560038": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560043": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560066": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560078": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    "560102": {"city": "Bengaluru", "state": "Karnataka", "rto_tier": 0},
    # Required Hyderabad (tier 0)
    "500032": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    "500001": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    "500016": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    "500034": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    "500081": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    "500084": {"city": "Hyderabad", "state": "Telangana", "rto_tier": 0},
    # Required Jaipur (tier 1)
    "302001": {"city": "Jaipur", "state": "Rajasthan", "rto_tier": 1},
    "302017": {"city": "Jaipur", "state": "Rajasthan", "rto_tier": 1},
    "302015": {"city": "Jaipur", "state": "Rajasthan", "rto_tier": 1},
    "302020": {"city": "Jaipur", "state": "Rajasthan", "rto_tier": 1},
    # Required Lucknow (tier 1)
    "226010": {"city": "Lucknow", "state": "Uttar Pradesh", "rto_tier": 1},
    "226016": {"city": "Lucknow", "state": "Uttar Pradesh", "rto_tier": 1},
    "226001": {"city": "Lucknow", "state": "Uttar Pradesh", "rto_tier": 1},
    "226024": {"city": "Lucknow", "state": "Uttar Pradesh", "rto_tier": 1},
    # Required Patna (tier 2)
    "800001": {"city": "Patna", "state": "Bihar", "rto_tier": 2},
    "800020": {"city": "Patna", "state": "Bihar", "rto_tier": 2},
    "800013": {"city": "Patna", "state": "Bihar", "rto_tier": 2},
    "800014": {"city": "Patna", "state": "Bihar", "rto_tier": 2},
    # Required Indore (tier 1)
    "452001": {"city": "Indore", "state": "Madhya Pradesh", "rto_tier": 1},
    "452010": {"city": "Indore", "state": "Madhya Pradesh", "rto_tier": 1},
    "452002": {"city": "Indore", "state": "Madhya Pradesh", "rto_tier": 1},
    "452016": {"city": "Indore", "state": "Madhya Pradesh", "rto_tier": 1},
    # Required Kochi (tier 0)
    "682016": {"city": "Kochi", "state": "Kerala", "rto_tier": 0},
    "682001": {"city": "Kochi", "state": "Kerala", "rto_tier": 0},
    "682020": {"city": "Kochi", "state": "Kerala", "rto_tier": 0},
    "682030": {"city": "Kochi", "state": "Kerala", "rto_tier": 0},
    # Required Tier-2 towns
    "845401": {"city": "Motihari", "state": "Bihar", "rto_tier": 2},
    "284001": {"city": "Jhansi", "state": "Uttar Pradesh", "rto_tier": 2},
    "341001": {"city": "Nagaur", "state": "Rajasthan", "rto_tier": 2},
    "822101": {"city": "Daltonganj", "state": "Jharkhand", "rto_tier": 2},
    # Chennai (tier 0)
    "600001": {"city": "Chennai", "state": "Tamil Nadu", "rto_tier": 0},
    "600020": {"city": "Chennai", "state": "Tamil Nadu", "rto_tier": 0},
    "600040": {"city": "Chennai", "state": "Tamil Nadu", "rto_tier": 0},
    "600042": {"city": "Chennai", "state": "Tamil Nadu", "rto_tier": 0},
    "600096": {"city": "Chennai", "state": "Tamil Nadu", "rto_tier": 0},
    # Kolkata (tier 0/1)
    "700001": {"city": "Kolkata", "state": "West Bengal", "rto_tier": 0},
    "700019": {"city": "Kolkata", "state": "West Bengal", "rto_tier": 0},
    "700064": {"city": "Kolkata", "state": "West Bengal", "rto_tier": 0},
    "700091": {"city": "Kolkata", "state": "West Bengal", "rto_tier": 1},
    # Ahmedabad (tier 0/1)
    "380001": {"city": "Ahmedabad", "state": "Gujarat", "rto_tier": 0},
    "380009": {"city": "Ahmedabad", "state": "Gujarat", "rto_tier": 0},
    "380015": {"city": "Ahmedabad", "state": "Gujarat", "rto_tier": 0},
    "380054": {"city": "Ahmedabad", "state": "Gujarat", "rto_tier": 0},
    # Surat (tier 1)
    "395001": {"city": "Surat", "state": "Gujarat", "rto_tier": 1},
    "395007": {"city": "Surat", "state": "Gujarat", "rto_tier": 1},
    "395009": {"city": "Surat", "state": "Gujarat", "rto_tier": 1},
    # Chandigarh (tier 0)
    "160001": {"city": "Chandigarh", "state": "Chandigarh", "rto_tier": 0},
    "160017": {"city": "Chandigarh", "state": "Chandigarh", "rto_tier": 0},
    "160022": {"city": "Chandigarh", "state": "Chandigarh", "rto_tier": 0},
    # Gurugram & Noida (tier 0/1)
    "122001": {"city": "Gurugram", "state": "Haryana", "rto_tier": 0},
    "122002": {"city": "Gurugram", "state": "Haryana", "rto_tier": 0},
    "122018": {"city": "Gurugram", "state": "Haryana", "rto_tier": 0},
    "201301": {"city": "Noida", "state": "Uttar Pradesh", "rto_tier": 0},
    "201304": {"city": "Noida", "state": "Uttar Pradesh", "rto_tier": 1},
    # Thane & Navi Mumbai (tier 0)
    "400601": {"city": "Thane", "state": "Maharashtra", "rto_tier": 0},
    "400604": {"city": "Thane", "state": "Maharashtra", "rto_tier": 0},
    "400703": {"city": "Navi Mumbai", "state": "Maharashtra", "rto_tier": 0},
    "400705": {"city": "Navi Mumbai", "state": "Maharashtra", "rto_tier": 0},
    # Bhopal & Gwalior (tier 1/2)
    "462001": {"city": "Bhopal", "state": "Madhya Pradesh", "rto_tier": 1},
    "462016": {"city": "Bhopal", "state": "Madhya Pradesh", "rto_tier": 1},
    "474001": {"city": "Gwalior", "state": "Madhya Pradesh", "rto_tier": 2},
    # Kanpur, Agra, Varanasi (tier 1/2)
    "208001": {"city": "Kanpur", "state": "Uttar Pradesh", "rto_tier": 1},
    "282001": {"city": "Agra", "state": "Uttar Pradesh", "rto_tier": 1},
    "221001": {"city": "Varanasi", "state": "Uttar Pradesh", "rto_tier": 2},
    # Tier 2/1 other cities
    "834001": {"city": "Ranchi", "state": "Jharkhand", "rto_tier": 2},
    "751001": {"city": "Bhubaneswar", "state": "Odisha", "rto_tier": 1},
    "781001": {"city": "Guwahati", "state": "Assam", "rto_tier": 1},
    "492001": {"city": "Raipur", "state": "Chhattisgarh", "rto_tier": 1},
    "248001": {"city": "Dehradun", "state": "Uttarakhand", "rto_tier": 1},
    "141001": {"city": "Ludhiana", "state": "Punjab", "rto_tier": 1},
    "143001": {"city": "Amritsar", "state": "Punjab", "rto_tier": 1},
    "180001": {"city": "Jammu", "state": "Jammu and Kashmir", "rto_tier": 2},
    "342001": {"city": "Jodhpur", "state": "Rajasthan", "rto_tier": 1},
    "313001": {"city": "Udaipur", "state": "Rajasthan", "rto_tier": 1},
    "324001": {"city": "Kota", "state": "Rajasthan", "rto_tier": 2},
    "641001": {"city": "Coimbatore", "state": "Tamil Nadu", "rto_tier": 0},
    "625001": {"city": "Madurai", "state": "Tamil Nadu", "rto_tier": 1},
    "530001": {"city": "Visakhapatnam", "state": "Andhra Pradesh", "rto_tier": 1},
    "520001": {"city": "Vijayawada", "state": "Andhra Pradesh", "rto_tier": 1},
    "695001": {"city": "Thiruvananthapuram", "state": "Kerala", "rto_tier": 0},
    "575001": {"city": "Mangaluru", "state": "Karnataka", "rto_tier": 0},
    "570001": {"city": "Mysuru", "state": "Karnataka", "rto_tier": 0},
    "422001": {"city": "Nashik", "state": "Maharashtra", "rto_tier": 1},
    "431001": {"city": "Chhatrapati Sambhajinagar", "state": "Maharashtra", "rto_tier": 1},
}

CUSTOMER_HISTORY: dict[str, dict[str, int]] = {
    "+919800000003": {"prior_orders": 9, "prior_rto": 0},
    "+919800000004": {"prior_orders": 6, "prior_rto": 0},
    "+919800000005": {"prior_orders": 12, "prior_rto": 0},
    "+919800000006": {"prior_orders": 5, "prior_rto": 0},
    "+919800000007": {"prior_orders": 8, "prior_rto": 0},
    "+919800000008": {"prior_orders": 7, "prior_rto": 0},
    "+919800000009": {"prior_orders": 2, "prior_rto": 1},
    "+919800000010": {"prior_orders": 3, "prior_rto": 1},
    "+919800000011": {"prior_orders": 3, "prior_rto": 2},
    "+919800000012": {"prior_orders": 2, "prior_rto": 2},
    "+919800000013": {"prior_orders": 1, "prior_rto": 1},
    "+919800000014": {"prior_orders": 10, "prior_rto": 0},
}

PRODUCTS = [
    ("KUM-OIL-30", "Kumkumadi Face Oil 30ml", 1499),
    ("ALOE-GEL-100", "Aloe Saffron Gel 100g", 899),
    ("NEEM-WASH-150", "Neem Tulsi Face Wash 150ml", 549),
    ("ASHWA-CAP-60", "Ashwagandha Vitality Capsules 60ct", 799),
    ("ROSE-MIST-100", "Kannauj Rose Water Mist 100ml", 449),
    ("KESAR-CREAM-50", "Kesar Glow Night Cream 50g", 1299),
    ("BHRING-OIL-200", "Bhringraj Hair Oil 200ml", 699),
    ("UBTAN-PACK-100", "Haldi Chandan Ubtan Pack 100g", 599),
]

FIRST_NAMES = [
    "Ananya", "Rohan", "Meera", "Vikram", "Sneha", "Arjun", "Kavita", "Aditya",
    "Pooja", "Siddharth", "Neha", "Karan", "Divya", "Nikhil", "Ritu", "Amit",
    "Shreya", "Manish", "Tanvi", "Suresh", "Aarti", "Deepak", "Nandini", "Rajesh",
    "Swati", "Gaurav", "Pallavi", "Vivek", "Komal", "Harsh",
]
LAST_NAMES = [
    "Sharma", "Patel", "Iyer", "Nair", "Kulkarni", "Gupta", "Joshi", "Rao",
    "Mehta", "Singh", "Chauhan", "Bhat", "Desai", "Agarwal", "Menon",
]


def iso(dt: datetime) -> str:
    """Format a UTC datetime as ISO-8601 with Z."""
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def make_event(
    ev_num: int,
    order_id: str,
    ts: datetime,
    ev_type: str,
    title: str,
    channel: str,
    source: str,
    actor: str,
    detail: dict | None = None,
) -> dict:
    """Build a TimelineEvent dict."""
    return {
        "event_id": f"ev_seed_{ev_num}",
        "order_id": order_id,
        "ts": iso(ts),
        "type": ev_type,
        "title": title,
        "detail": detail or {},
        "channel": channel,
        "source": source,
        "actor": actor,
        "simulated": True,
    }


def main() -> None:
    """Generate all three seed data files."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    (DATA_DIR / "pincodes.json").write_text(
        json.dumps(PINCODES, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (DATA_DIR / "customer_history.json").write_text(
        json.dumps(CUSTOMER_HISTORY, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    now = datetime.now(timezone.utc).replace(microsecond=0)
    orders: list[dict] = []
    events: list[dict] = []
    ev_counter = 1

    def add_ev(order_id: str, ts: datetime, ev_type: str, title: str, channel: str, source: str, actor: str, detail: dict | None = None) -> None:
        nonlocal ev_counter
        events.append(make_event(ev_counter, order_id, ts, ev_type, title, channel, source, actor, detail))
        ev_counter += 1

    # --- 30 non-hero orders: RS-1001 .. RS-1030 ---
    # Distribution:
    # 4 DELIVERED (LOW)
    # 3 SHIPPED (LOW)
    # 3 READY_TO_SHIP (LOW)
    # 8 AWAITING_CONFIRMATION (MEDIUM, 4 missing landmark)
    # 4 AWAITING_CALL (HIGH, missing flat, tier-2 pincodes)
    # 2 HELD_FOR_REVIEW (VERY_HIGH, prior_rto >= 2)
    # 3 NDR (MEDIUM, COD_APPROVED, ndr_case OPEN, 1 attempt, reasons mixed)
    # 2 RTO_INITIATED (HIGH, 2 attempts)
    # 1 CANCELLED (HIGH, intent DECLINED)
    specs = (
        [("DELIVERED", "LOW")] * 4
        + [("SHIPPED", "LOW")] * 3
        + [("READY_TO_SHIP", "LOW")] * 3
        + [("AWAITING_CONFIRMATION", "MEDIUM")] * 8
        + [("AWAITING_CALL", "HIGH")] * 4
        + [("HELD_FOR_REVIEW", "VERY_HIGH")] * 2
        + [("NDR", "MEDIUM")] * 3
        + [("RTO_INITIATED", "HIGH")] * 2
        + [("CANCELLED", "HIGH")] * 1
    )

    low_pins = ["411001", "400050", "560034", "500032", "682016", "110024", "411014", "400053", "560076", "411045"]
    med_pins = ["440010", "302001", "226010", "452001", "110059", "110092", "440012", "302017", "226016", "452010", "380001"]
    high_pins = ["800001", "845401", "284001", "341001", "822101", "800020", "834001"]

    ndr_reasons = ["CUSTOMER_UNAVAILABLE", "ADDRESS_NOT_FOUND", "COD_NOT_READY"]

    for idx, (state, band) in enumerate(specs):
        num = 1001 + idx
        order_id = f"RS-{num}"
        merchant_order_id = f"KC-{88000 + num}"
        created = now - timedelta(hours=47 - idx * 1.4)
        sku, prod_name, price = PRODUCTS[idx % len(PRODUCTS)]
        name = f"{FIRST_NAMES[idx]} {LAST_NAMES[idx % len(LAST_NAMES)]}"

        # Pick phone (loyal for LOW, mixed/risky for higher bands)
        if band == "LOW":
            phone = f"+9198000000{3 + (idx % 6):02d}"
        elif band == "VERY_HIGH":
            phone = f"+9198000000{11 + (idx % 2):02d}"
        elif band == "HIGH":
            phone = f"+9198000000{9 + (idx % 2):02d}"
        else:
            phone = f"+9198000000{15 + idx:02d}"

        hist = CUSTOMER_HISTORY.get(phone, {"prior_orders": 0, "prior_rto": 0})
        customer = {
            "customer_id": f"cust_{num}",
            "name": name,
            "phone": phone,
            "preferred_language": "hi" if idx % 3 != 0 else "en",
            "prior_orders": hist["prior_orders"],
            "prior_rto": hist["prior_rto"],
        }

        # Payment
        if state == "DELIVERED" and idx % 2 == 0:
            pay_mode, pay_status, paid_at = "PREPAID", "PAID", iso(created + timedelta(minutes=1))
        elif state == "SHIPPED" and idx % 2 == 0:
            pay_mode, pay_status, paid_at = "PREPAID", "PAID", iso(created + timedelta(minutes=1))
        elif state in ("DELIVERED", "SHIPPED", "READY_TO_SHIP", "NDR"):
            pay_mode, pay_status, paid_at = "COD", "COD_APPROVED", None
        else:
            pay_mode, pay_status, paid_at = "COD", "PENDING", None

        payment = {
            "mode": pay_mode,
            "status": pay_status,
            "amount_inr": price,
            "link_id": None,
            "link_url": None,
            "offer_id": None,
            "paid_at": paid_at,
        }

        # Address
        if band == "LOW":
            pin = low_pins[idx % len(low_pins)]
            info = PINCODES[pin]
            address = {
                "raw": f"Flat {101 + idx}, Lotus Residency, MG Road, Near Central Park, {info['city']} {pin}",
                "flat_house": f"Flat {101 + idx}",
                "building": "Lotus Residency",
                "street": "MG Road",
                "landmark": "Central Park",
                "locality": "Central",
                "city": info["city"],
                "state": info["state"],
                "pincode": pin,
                "missing_fields": [],
                "issues": [],
                "completeness_score": 1.0,
                "lat": None,
                "lng": None,
            }
            addr_status = "VERIFIED"
        elif state == "AWAITING_CONFIRMATION":
            pin = med_pins[idx % len(med_pins)]
            info = PINCODES[pin]
            missing_lm = (idx % 2 == 0)
            address = {
                "raw": f"House {20 + idx}, Civil Lines, {info['city']} {pin}",
                "flat_house": f"House {20 + idx}",
                "building": None,
                "street": "Civil Lines",
                "landmark": None if missing_lm else "City Mall",
                "locality": "Civil Lines",
                "city": info["city"],
                "state": info["state"],
                "pincode": pin,
                "missing_fields": ["landmark"] if missing_lm else [],
                "issues": [],
                "completeness_score": 0.75 if missing_lm else 0.9,
                "lat": None,
                "lng": None,
            }
            addr_status = "NEEDS_REVIEW" if missing_lm else "VERIFIED"
        elif state == "AWAITING_CALL":
            pin = high_pins[idx % len(high_pins)]
            info = PINCODES[pin]
            address = {
                "raw": f"Near Bus Stand, Main Bazaar, {info['city']} {pin}",
                "flat_house": None,
                "building": None,
                "street": "Main Bazaar",
                "landmark": "Bus Stand",
                "locality": "Main Bazaar",
                "city": info["city"],
                "state": info["state"],
                "pincode": pin,
                "missing_fields": ["flat_house", "building"],
                "issues": ["HIGH_RTO_PINCODE"],
                "completeness_score": 0.5,
                "lat": None,
                "lng": None,
            }
            addr_status = "INCOMPLETE"
        else:
            pin = high_pins[idx % len(high_pins)] if band in ("HIGH", "VERY_HIGH") else med_pins[idx % len(med_pins)]
            info = PINCODES[pin]
            address = {
                "raw": f"B-{10 + idx}, Station Road, Near Clock Tower, {info['city']} {pin}",
                "flat_house": f"B-{10 + idx}",
                "building": None,
                "street": "Station Road",
                "landmark": "Clock Tower",
                "locality": "Station Road",
                "city": info["city"],
                "state": info["state"],
                "pincode": pin,
                "missing_fields": [],
                "issues": [],
                "completeness_score": 0.9,
                "lat": None,
                "lng": None,
            }
            addr_status = "VERIFIED"

        # Risk score matching band thresholds: <0.35 LOW, 0.35..0.59 MEDIUM, 0.60..0.84 HIGH, >=0.85 VERY_HIGH
        if band == "LOW":
            score, ml_s, rules_s = 0.18, 0.15, 0.22
            reasons = [{"code": "LOYAL_CUSTOMER", "label": "Repeat customer with zero RTO", "weight": 0.05}]
        elif band == "MEDIUM":
            score, ml_s, rules_s = 0.45, 0.42, 0.48
            reasons = [
                {"code": "COD_PAYMENT", "label": "Cash on delivery", "weight": 0.20},
                {"code": "TIER1_PINCODE", "label": "Moderate historical RTO pincode", "weight": 0.12},
            ]
        elif band == "HIGH":
            score, ml_s, rules_s = 0.71, 0.68, 0.74
            reasons = [
                {"code": "COD_PAYMENT", "label": "Cash on delivery", "weight": 0.20},
                {"code": "TIER2_PINCODE", "label": "High historical RTO pincode", "weight": 0.18},
                {"code": "ADDRESS_MISSING_FLAT", "label": "Flat / house number missing", "weight": 0.15},
            ]
        else:
            score, ml_s, rules_s = 0.90, 0.88, 0.92
            reasons = [
                {"code": "PRIOR_RTO_HISTORY", "label": "Multiple prior RTOs on phone", "weight": 0.35},
                {"code": "COD_PAYMENT", "label": "Cash on delivery", "weight": 0.20},
                {"code": "TIER2_PINCODE", "label": "High historical RTO pincode", "weight": 0.18},
            ]

        risk = {
            "score": score,
            "band": band,
            "ml_score": ml_s,
            "rules_score": rules_s,
            "method": "bqml+rules",
            "reasons": reasons,
            "model_version": "v1",
            "scored_at": iso(created + timedelta(seconds=10)),
        }

        intent = "CONFIRMED" if state in ("DELIVERED", "SHIPPED", "READY_TO_SHIP", "NDR") else ("DECLINED" if state == "CANCELLED" else "UNKNOWN")
        awb = f"AWB{pin}{num}" if state in ("DELIVERED", "SHIPPED", "NDR", "RTO_INITIATED") else None
        attempts = 1 if state == "NDR" else (2 if state == "RTO_INITIATED" else 0)

        ndr_case = None
        if state == "NDR":
            reason = ndr_reasons[idx % len(ndr_reasons)]
            ndr_case = {
                "case_id": f"NDR-{num}",
                "order_id": order_id,
                "status": "OPEN",
                "attempts": [
                    {
                        "attempt_no": 1,
                        "reason": reason,
                        "courier_event_id": f"ce_{num}_1",
                        "ts": iso(created + timedelta(hours=18)),
                    }
                ],
                "customer_statement": None,
                "dispute_id": None,
                "reattempt_requested_for": None,
                "early_rto_requested": False,
            }

        next_action_map = {
            "DELIVERED": "Order delivered",
            "SHIPPED": "In transit",
            "READY_TO_SHIP": "Dispatch via courier",
            "AWAITING_CONFIRMATION": "Await WhatsApp confirmation",
            "AWAITING_CALL": "Call customer (HIGH risk)",
            "HELD_FOR_REVIEW": "Manual merchant review",
            "NDR": "Recover NDR via voice/WhatsApp",
            "RTO_INITIATED": "Return to origin in progress",
            "CANCELLED": "Order cancelled",
        }

        updated = created + timedelta(hours=20 if state in ("DELIVERED", "NDR", "RTO_INITIATED") else 1)
        orders.append(
            {
                "order_id": order_id,
                "merchant_id": "kesar-demo",
                "merchant_order_id": merchant_order_id,
                "created_at": iso(created),
                "state": state,
                "customer": customer,
                "items": [{"sku": sku, "name": prod_name, "qty": 1, "price_inr": price}],
                "order_value_inr": price,
                "payment": payment,
                "address": address,
                "address_status": addr_status,
                "intent_status": intent,
                "risk": risk,
                "next_action": next_action_map[state],
                "ndr_case": ndr_case,
                "courier_awb": awb,
                "attempt_count": attempts,
                "is_demo_hero": False,
                "simulated": True,
                "updated_at": iso(updated),
            }
        )

        # Base events
        add_ev(order_id, created + timedelta(seconds=2), "ORDER_RECEIVED", "Order received from Kesar & Co.", "SYSTEM", "system_observed", "merchant")
        add_ev(order_id, created + timedelta(seconds=6), "ADDRESS_ANALYZED", f"Address analyzed ({addr_status})", "SYSTEM", "model_inferred", "gemini-3.8-flash")
        add_ev(order_id, created + timedelta(seconds=10), "RISK_SCORED", f"Risk scored {score:.2f} ({band})", "SYSTEM", "model_inferred", "bigquery-ml")
        add_ev(order_id, created + timedelta(seconds=14), "ROUTED", f"Routed to {state}", "SYSTEM", "system_observed", "policy-engine")

        if state == "AWAITING_CONFIRMATION":
            add_ev(order_id, created + timedelta(minutes=1), "WHATSAPP_SENT", "WhatsApp confirmation sent", "WHATSAPP_SIM", "system_observed", "policy-engine")
        elif state in ("SHIPPED", "DELIVERED"):
            add_ev(order_id, created + timedelta(hours=2), "ORDER_SHIPPED", f"Shipped via {awb}", "COURIER", "courier_reported", "courier-sim")
            if state == "DELIVERED":
                add_ev(order_id, created + timedelta(hours=20), "ORDER_DELIVERED", "Delivered to customer", "COURIER", "courier_reported", "courier-sim")
        elif state == "NDR":
            add_ev(order_id, created + timedelta(hours=2), "ORDER_SHIPPED", f"Shipped via {awb}", "COURIER", "courier_reported", "courier-sim")
            add_ev(order_id, created + timedelta(hours=18), "NDR_REPORTED", "Courier reported NDR (Attempt 1)", "COURIER", "courier_reported", "courier-sim")
        elif state == "RTO_INITIATED":
            add_ev(order_id, created + timedelta(hours=2), "ORDER_SHIPPED", f"Shipped via {awb}", "COURIER", "courier_reported", "courier-sim")
            add_ev(order_id, created + timedelta(hours=20), "RTO_INITIATED", "RTO initiated after 2 failed attempts", "COURIER", "courier_reported", "courier-sim")
        elif state == "CANCELLED":
            add_ev(order_id, created + timedelta(minutes=15), "INTENT_DECLINED", "Customer declined order", "WHATSAPP_SIM", "customer_reported", "customer")

    # --- Hero 1: RS-1042 Priya Deshmukh ---
    priya_created = now - timedelta(hours=2)
    orders.append(
        {
            "order_id": "RS-1042",
            "merchant_id": "kesar-demo",
            "merchant_order_id": "KC-88231",
            "created_at": iso(priya_created),
            "state": "AWAITING_CALL",
            "customer": {
                "customer_id": "cust_priya",
                "name": "Priya Deshmukh",
                "phone": "+919800000001",
                "preferred_language": "hi",
                "prior_orders": 0,
                "prior_rto": 0,
            },
            "items": [{"sku": "KUM-OIL-30", "name": "Kumkumadi Face Oil 30ml", "qty": 1, "price_inr": 1499}],
            "order_value_inr": 1499,
            "payment": {
                "mode": "COD",
                "status": "PENDING",
                "amount_inr": 1499,
                "link_id": None,
                "link_url": None,
                "offer_id": None,
                "paid_at": None,
            },
            "address": {
                "raw": "Near Ganesh temple, Kothrud, Pune 411038",
                "flat_house": None,
                "building": None,
                "street": None,
                "landmark": "Ganesh temple",
                "locality": "Kothrud",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411038",
                "missing_fields": ["flat_house", "building"],
                "issues": [],
                "completeness_score": 0.5,
                "lat": None,
                "lng": None,
            },
            "address_status": "NEEDS_REVIEW",
            "intent_status": "UNKNOWN",
            "risk": {
                "score": 0.72,
                "band": "HIGH",
                "ml_score": 0.70,
                "rules_score": 0.75,
                "method": "bqml+rules",
                "reasons": [
                    {"code": "ADDRESS_MISSING_FLAT", "label": "Flat / house number missing", "weight": 0.15},
                    {"code": "FIRST_ORDER", "label": "First order from this customer", "weight": 0.10},
                    {"code": "COD_PAYMENT", "label": "Cash on delivery", "weight": 0.20},
                    {"code": "ADDRESS_MISSING_BUILDING", "label": "Building / society name missing", "weight": 0.08},
                ],
                "model_version": "v1",
                "scored_at": iso(priya_created + timedelta(seconds=10)),
            },
            "next_action": "Call customer (HIGH risk)",
            "ndr_case": None,
            "courier_awb": None,
            "attempt_count": 0,
            "is_demo_hero": True,
            "simulated": True,
            "updated_at": iso(priya_created + timedelta(seconds=15)),
        }
    )
    add_ev("RS-1042", priya_created + timedelta(seconds=2), "ORDER_RECEIVED", "Order received from Kesar & Co.", "SYSTEM", "system_observed", "merchant")
    add_ev("RS-1042", priya_created + timedelta(seconds=6), "ADDRESS_ANALYZED", "Address analyzed (NEEDS_REVIEW)", "SYSTEM", "model_inferred", "gemini-3.8-flash")
    add_ev("RS-1042", priya_created + timedelta(seconds=10), "RISK_SCORED", "Risk scored 0.72 (HIGH)", "SYSTEM", "model_inferred", "bigquery-ml")
    add_ev("RS-1042", priya_created + timedelta(seconds=14), "ROUTED", "Routed to AWAITING_CALL", "SYSTEM", "system_observed", "policy-engine")

    # --- Hero 2: RS-1077 Rahul Verma ---
    rahul_created = now - timedelta(hours=12)
    orders.append(
        {
            "order_id": "RS-1077",
            "merchant_id": "kesar-demo",
            "merchant_order_id": "KC-88277",
            "created_at": iso(rahul_created),
            "state": "OUT_FOR_DELIVERY",
            "customer": {
                "customer_id": "cust_rahul",
                "name": "Rahul Verma",
                "phone": "+919800000002",
                "preferred_language": "hi",
                "prior_orders": 0,
                "prior_rto": 0,
            },
            "items": [{"sku": "ALOE-GEL-100", "name": "Aloe Saffron Gel 100g", "qty": 1, "price_inr": 899}],
            "order_value_inr": 899,
            "payment": {
                "mode": "COD",
                "status": "COD_APPROVED",
                "amount_inr": 899,
                "link_id": None,
                "link_url": None,
                "offer_id": None,
                "paid_at": None,
            },
            "address": {
                "raw": "Flat 302, Shanti Apartments, 14 MG Road, near Regal Square, Indore 452001",
                "flat_house": "Flat 302",
                "building": "Shanti Apartments",
                "street": "14 MG Road",
                "landmark": "Regal Square",
                "locality": "MG Road",
                "city": "Indore",
                "state": "Madhya Pradesh",
                "pincode": "452001",
                "missing_fields": [],
                "issues": [],
                "completeness_score": 1.0,
                "lat": None,
                "lng": None,
            },
            "address_status": "VERIFIED",
            "intent_status": "CONFIRMED",
            "risk": {
                "score": 0.41,
                "band": "MEDIUM",
                "ml_score": 0.39,
                "rules_score": 0.43,
                "method": "bqml+rules",
                "reasons": [
                    {"code": "COD_PAYMENT", "label": "Cash on delivery", "weight": 0.20},
                    {"code": "FIRST_ORDER", "label": "First order from this customer", "weight": 0.10},
                ],
                "model_version": "v1",
                "scored_at": iso(rahul_created + timedelta(seconds=10)),
            },
            "next_action": "Out for delivery",
            "ndr_case": None,
            "courier_awb": "AWB4520017701",
            "attempt_count": 0,
            "is_demo_hero": True,
            "simulated": True,
            "updated_at": iso(rahul_created + timedelta(hours=10)),
        }
    )
    add_ev("RS-1077", rahul_created + timedelta(seconds=2), "ORDER_RECEIVED", "Order received from Kesar & Co.", "SYSTEM", "system_observed", "merchant")
    add_ev("RS-1077", rahul_created + timedelta(seconds=6), "ADDRESS_ANALYZED", "Address analyzed (VERIFIED)", "SYSTEM", "model_inferred", "gemini-3.8-flash")
    add_ev("RS-1077", rahul_created + timedelta(seconds=10), "RISK_SCORED", "Risk scored 0.41 (MEDIUM)", "SYSTEM", "model_inferred", "bigquery-ml")
    add_ev("RS-1077", rahul_created + timedelta(seconds=14), "ROUTED", "Routed to AWAITING_CONFIRMATION", "SYSTEM", "system_observed", "policy-engine")
    add_ev("RS-1077", rahul_created + timedelta(minutes=1), "WHATSAPP_SENT", "WhatsApp confirmation sent", "WHATSAPP_SIM", "system_observed", "policy-engine")
    add_ev("RS-1077", rahul_created + timedelta(minutes=8), "INTENT_CONFIRMED", "Customer confirmed COD order", "WHATSAPP_SIM", "customer_reported", "customer")
    add_ev("RS-1077", rahul_created + timedelta(hours=4), "ORDER_SHIPPED", "Shipped via AWB4520017701", "COURIER", "courier_reported", "courier-sim")
    add_ev("RS-1077", rahul_created + timedelta(hours=10), "OUT_FOR_DELIVERY", "Out for delivery", "COURIER", "courier_reported", "courier-sim")

    (DATA_DIR / "seed_orders.json").write_text(
        json.dumps({"orders": orders, "events": events}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"Generated {len(PINCODES)} pincodes, {len(CUSTOMER_HISTORY)} customer histories, {len(orders)} orders, {len(events)} events.")


if __name__ == "__main__":
    main()
