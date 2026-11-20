#!/usr/bin/env bash
# OWNER: A
# Post-deploy smoke checks for a live RTO Shield AI Cloud Run URL.
set -euo pipefail

if [[ -z "${1:-}" ]]; then
  echo "Usage: $0 <base_url>" >&2
  exit 1
fi

BASE_URL="${1%/}"
BODY_FILE="/tmp/body"
FAILURES=0

pass() {
  echo "PASS: $1"
}

fail() {
  echo "FAIL: $1"
  FAILURES=$((FAILURES + 1))
}

# 1. GET /api/health
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' "$BASE_URL/api/health" || echo "000")"
if [[ "$code" == "200" ]] && grep -q '"repo":"firestore"' "$BODY_FILE"; then
  pass "GET /api/health"
else
  fail "GET /api/health (HTTP $code)"
fi

# 2. GET /
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' "$BASE_URL/" || echo "000")"
if [[ "$code" == "200" ]] && grep -q '<div id="root"' "$BODY_FILE"; then
  pass "GET /"
else
  fail "GET / (HTTP $code)"
fi

# 3. POST /api/demo/reset
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/demo/reset" || echo "000")"
if [[ "$code" == "200" ]] && grep -q '"count"' "$BODY_FILE"; then
  pass "POST /api/demo/reset"
else
  fail "POST /api/demo/reset (HTTP $code)"
fi

# 4. POST /api/demo/new-order
ORDER_ID=""
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/demo/new-order" \
  -H 'Content-Type: application/json' \
  -d '{"template":"PRIYA_HERO"}' || echo "000")"
if [[ "$code" == "200" ]] && grep -q 'order_id' "$BODY_FILE"; then
  ORDER_ID="$(python3 -c 'import sys,json; print(json.load(sys.stdin)["order_id"])' < "$BODY_FILE" || true)"
  if [[ -n "$ORDER_ID" ]]; then
    pass "POST /api/demo/new-order"
  else
    fail "POST /api/demo/new-order (missing order_id)"
  fi
else
  fail "POST /api/demo/new-order (HTTP $code)"
fi

# 5. GET /api/orders/<id>
if [[ -n "$ORDER_ID" ]]; then
  code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' "$BASE_URL/api/orders/$ORDER_ID" || echo "000")"
  if [[ "$code" == "200" ]] && grep -q '"events"' "$BODY_FILE" && grep -q 'RISK_SCORED' "$BODY_FILE"; then
    pass "GET /api/orders/<id>"
  else
    fail "GET /api/orders/<id> (HTTP $code)"
  fi
else
  fail "GET /api/orders/<id> (skipped: no order_id)"
fi

# 6. GET /api/metrics/overview
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' "$BASE_URL/api/metrics/overview" || echo "000")"
if [[ "$code" == "200" ]]; then
  pass "GET /api/metrics/overview"
else
  fail "GET /api/metrics/overview (HTTP $code)"
fi

# 7. POST /api/voice/test-session (never print response body)
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' -X POST "$BASE_URL/api/voice/test-session" || echo "000")"
if [[ "$code" == "200" ]] && grep -q 'token' "$BODY_FILE"; then
  pass "POST /api/voice/test-session"
else
  if grep -qi 'gemini' "$BODY_FILE" 2>/dev/null || [[ "$code" == "502" || "$code" == "503" || "$code" == "500" ]]; then
    fail "POST /api/voice/test-session (HTTP $code GEMINI)"
  else
    fail "POST /api/voice/test-session (HTTP $code)"
  fi
fi

# 8. GET /api/orders?limit=1
code="$(curl -sS -o "$BODY_FILE" -w '%{http_code}' "$BASE_URL/api/orders?limit=1" || echo "000")"
if [[ "$code" == "200" ]]; then
  pass "GET /api/orders?limit=1"
else
  fail "GET /api/orders?limit=1 (HTTP $code)"
fi

if [[ "$FAILURES" -gt 0 ]]; then
  exit 1
fi
