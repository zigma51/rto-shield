# W1-ADDR (B3) — Address intelligence with Gemini Flash + eval (Nelson, branch `feat/address-intel`, ~2 h)
Start after `p0/backend` is merged to main (it needs `app.models` and the service stubs). Does not depend on `feat/ingest`; `data/pincodes.json` may not exist yet — the code must cope.

## Read first
`prompts/00_AGENT_RULES.md`, `AGENTS.md` §3, §5.6, `docs/02_CONTRACTS.md` §2 (`Address`), §4, `backend/app/models.py`, `backend/app/services/address.py`, `backend/app/services/gemini_text.py`, `backend/app/routers/address.py`.

## Allowed paths
`backend/app/services/address.py`, `backend/app/services/gemini_text.py`, `backend/app/routers/address.py`, `backend/tests/test_address.py`, `backend/tests/test_gemini_text.py`, `backend/tests/address_eval.json`, `backend/tests/address_eval.py`.
Do NOT edit `models.py`, `config.py`, `main.py`, `data/*`, or any `# OWNER: A` file.

## 0. API verification (MANDATORY first; paste findings in the report)
Run and read the output of:
```bash
python -c "from google import genai; from google.genai import types; import inspect; print(inspect.signature(genai.Client().models.generate_content if False else types.GenerateContentConfig)); print(list(types.GenerateContentConfig.model_fields)[:60]); print(list(types.HttpOptions.model_fields))"
```
Confirm the real field names for: `system_instruction`, `response_mime_type`, `response_schema`, `temperature`, and the request timeout inside `HttpOptions` (and its unit). Confirm that the response exposes the parsed Pydantic object (`response.parsed`) when `response_schema` is a Pydantic class; if not, parse `response.text` with `model_validate_json`. Use the real names, not the ones in this spec, if they differ, and note it.

## 1. `services/gemini_text.py`
```python
def generate_json(prompt: str, schema: type[BaseModel], system: str | None = None) -> BaseModel | None
```
- Returns `None` (never raises) when `settings.gemini_api_key` is empty, on any exception, on timeout, or on schema-validation failure. Log a warning with the exception class only (never the prompt text, never the key).
- Model from `get_settings().gemini_text_model`. Temperature 0.1. Timeout 8 seconds. Structured output via `response_mime_type="application/json"` and `response_schema=schema`.
- Create the client lazily and cache it (`functools.lru_cache`).
- Add `def generate_text(prompt: str, system: str | None = None, max_chars: int = 600) -> str | None` with the same safety rules (used later by B4); plain text, truncated to `max_chars`.

## 2. `services/address.py`
```python
class ExtractedAddress(BaseModel):   # structured-output schema
    flat_house: str | None = None
    building: str | None = None
    street: str | None = None
    landmark: str | None = None
    locality: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
```
Public functions:
- `analyze(raw: str, city: str | None, pincode: str | None) -> Address` — never raises.
- `recompute(address: Address) -> Address` — recomputes `missing_fields`, `issues`, `completeness_score` from the structured fields only (no Gemini). Used after `update_address`.
- `load_pincodes() -> dict` — `lru_cache`; reads `backend/app/data/pincodes.json` (`{pin: {city, state, rto_tier}}`); returns `{}` if the file does not exist.

`analyze` steps:
1. Gemini extraction: `generate_json(prompt, ExtractedAddress, system=SYSTEM)` where
```
SYSTEM = "You extract structured fields from Indian delivery addresses written in English, Hindi, Hinglish or Devanagari. Return null for any field not present in the text. Never guess or invent values. Copy values from the text; do not translate building or landmark names. Return city and state in English (Roman script). flat_house = flat/house/room/plot number only (e.g. '302', 'B-204', 'Room 7'). building = building/society/apartment/chawl name. street = road/lane/gali name or number. landmark = the place used for direction (after 'near', 'opp', 'behind', 'ke paas', 'ke saamne'), without the word 'near'. locality = area/sector/nagar/colony. pincode = 6 digits."
prompt = f"Address: {raw}\nHint city: {city or ''}\nHint pincode: {pincode or ''}"
```
2. If it returns `None`, use `regex_extract(raw, city, pincode)` (deterministic fallback, below).
3. Fill `city` / `pincode` from the hints if still empty.
4. Deterministic checks (same for both paths), via `apply_checks(addr: Address) -> Address`:
   - pincode valid iff it matches `^\d{6}$`; invalid non-empty → issue `PINCODE_INVALID`.
   - If valid and in `load_pincodes()`: fill `state` if empty; if city is set and `normalize_city(city) != normalize_city(entry.city)` → issue `PINCODE_CITY_MISMATCH`. If valid but not in the file → no issue (advisory only).
   - `normalize_city`: lowercase, strip, aliases `{"bangalore": "bengaluru", "bombay": "mumbai", "poona": "pune", "gurugram": "gurgaon", "new delhi": "delhi"}`.
   - `missing_fields` = in this order, any of: `"flat_house"` (flat_house empty), `"building"` (both building and street empty), `"landmark"` (landmark empty), `"pincode"` (no valid pincode).
   - `completeness_score = (4 - len(missing_fields)) / 4`, rounded to 2 decimals.
   - `raw` is preserved unchanged.
Example: "Near Ganesh temple, Kothrud, Pune 411038" → landmark "Ganesh temple", locality "Kothrud", city "Pune", pincode "411038", `missing_fields == ["flat_house", "building"]`, completeness 0.5.

`regex_extract(raw, city, pincode) -> Address` (pure, no network):
- pincode: first `\b\d{6}\b`.
- landmark: text after `\b(near|nr\.?|opp\.?|opposite|behind|beside)\b\s+` up to the next comma; or text before `\s+(ke paas|ke saamne|ke samne)`.
- flat_house: first match of `\b(flat|house|h\.?\s?no\.?|room|plot|rm)\.?\s*(no\.?)?\s*[#:-]?\s*([A-Za-z]?-?\d[\w/-]*)` (capture the number part) or a leading token like `B-204`.
- building: a comma-separated segment containing any of `apartment|apartments|society|residency|heights|tower|towers|chawl|bhavan|building|nagri|complex|villa`.
- street: a segment containing `road|rd|lane|gali|marg|street|st\.`.
- city: the hint city, else the pincode's city from `load_pincodes()`, else None.

## 3. `routers/address.py`
`POST /api/address/analyze` (model `AddressAnalyzeRequest` → `Address`) calls `analyze`. Remove the 501 path.

## 4. Eval set `backend/tests/address_eval.json`
Array of 15 objects `{ "raw", "expected": {flat_house, building, landmark, city, pincode, missing_fields} }` — use EXACTLY these (null = must be empty):
1. "Near Ganesh temple, Kothrud, Pune 411038" → null, null, "Ganesh temple", "Pune", "411038", ["flat_house","building"]
2. "Flat 302, Shanti Apartments, 14 MG Road, near Regal Square, Indore 452001" → "302", "Shanti Apartments", "Regal Square", "Indore", "452001", []
3. "B-204 Sai Residency, Baner Road, Pune" → "B-204", "Sai Residency", null, "Pune", null, ["landmark","pincode"]
4. "mera ghar Hanuman mandir ke paas, Sector 12, Dwarka, Delhi 110078" → null, null, "Hanuman mandir", "Delhi", "110078", ["flat_house","building"]
5. "फ्लैट 501, गंगा अपार्टमेंट, सिविल लाइन्स, नागपुर 440001" → "501", "गंगा अपार्टमेंट", null, "Nagpur", "440001", ["landmark"]
6. "H.No. 12-3-45, Tarnaka, Secunderabad, Hyderabad 500017" → "12-3-45", null, null, "Hyderabad", "500017", ["building","landmark"]
7. "Room 7, Om Sai Chawl, Kurla West, Mumbai 400070" → "Room 7", "Om Sai Chawl", null, "Mumbai", "400070", ["landmark"]
8. "Plot 45, Sector 62, Noida, UP 201301" → "Plot 45", null, null, "Noida", "201301", ["building","landmark"]
9. "Behind City Mall, MI Road, Jaipur 302001" → null, null, "City Mall", "Jaipur", "302001", ["flat_house"]   (street "MI Road" counts as building)
10. "Koramangala Bangalore" → null, null, null, "Bengaluru", null, ["flat_house","building","landmark","pincode"]
11. "Flat 12, Lotus Heights, Andheri East, Mumbai 411001" → "12", "Lotus Heights", null, "Mumbai", "411001", ["landmark"]  (also expects issue PINCODE_CITY_MISMATCH when pincodes.json contains 411001 = Pune)
12. "Flr 3, Wing B, Sunrise Tower, near Metro Station, Whitefield, Bengaluru 560066" → "3", "Sunrise Tower", "Metro Station", "Bengaluru", "560066", []
13. "flat no 8 gokul nagri opp sbi bank thane west 400601" → "8", "gokul nagri", "sbi bank", "Thane", "400601", []
14. "C/o Sharma ji, Gali no 4, Laxmi Nagar, Delhi - 110092" → null, null, null, "Delhi", "110092", ["flat_house","landmark"]  (street "Gali no 4")
15. "Opp. Bus Stand, Main Road, Motihari, Bihar 845401" → null, null, "Bus Stand", "Motihari", "845401", ["flat_house"]
Scoring in `address_eval.py`: a text field is correct if both empty, or after lowercasing/stripping punctuation one contains the other (apply the city alias map); `missing_fields` compared as sets. Print per-field accuracy, overall accuracy, and the cases that failed; write `backend/tests/address_eval_results.json` with `{"mode": "gemini"|"fallback", "overall": 0.0, "per_field": {...}}`. `--fallback-only` flag forces the regex path. Target (report, don't fake): Gemini ≥ 85% overall; fallback ≥ 55%.

## 5. Unit tests (no network)
`conftest`-free: monkeypatch `app.services.address.generate_json` to return `None` → asserts the regex path works on cases 1, 2, 3, 12, 13 (flat/landmark/pincode/missing_fields). Monkeypatch it to return a fake `ExtractedAddress` → asserts `apply_checks` sets `PINCODE_CITY_MISMATCH` (monkeypatch `load_pincodes` to `{"411001": {"city": "Pune", "state": "Maharashtra", "rto_tier": 0}}`), invalid pincode "12345" gives `PINCODE_INVALID`, `recompute` after filling `flat_house` and `building` drops them from `missing_fields` and raises completeness. `test_gemini_text.py`: with empty API key `generate_json` returns `None` without exceptions. Endpoint test: `POST /api/address/analyze` with the key unset returns 200 and a valid `Address` (fallback).

## Verify (paste output)
```bash
ruff check backend && (cd backend && pytest -q)
python backend/tests/address_eval.py --fallback-only
GEMINI_API_KEY=... python backend/tests/address_eval.py        # only if a key is available; else say "Gemini eval NOT run"
```
Commits: `feat: gemini text helper`, `feat: address analysis and eval`.
