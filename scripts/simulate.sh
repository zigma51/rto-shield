#!/usr/bin/env bash
# OWNER: A
# Usage: scripts/simulate.sh order samples/order_priya.json
#        scripts/simulate.sh courier RS-1001 NDR CUSTOMER_UNAVAILABLE
set -euo pipefail
BASE_URL="${BASE_URL:-http://localhost:8000}"
SECRET="${WEBHOOK_SECRET:-dev-secret}"
sig() { printf '%s' "$1" | openssl dgst -sha256 -hmac "$SECRET" -hex | sed 's/^.* //'; }
post() { local path="$1" body="$2"; curl -sS -X POST "$BASE_URL$path" -H "Content-Type: application/json" -H "X-RTO-Signature: $(sig "$body")" --data-binary "$body"; echo; }
case "${1:-}" in
  order) body="$(jq -c '.event_id = "evt_" + (now|tostring)' "$2")"; post /webhooks/orders "$body" ;;
  courier) body="$(jq -nc --arg o "$2" --arg s "$3" --arg r "${4:-}" '{event_id:("evt_"+(now|tostring)),order_id:$o,awb:"AWB0000000000",status:$s,ndr_reason:(if $r=="" then null else $r end),ts:(now|todate)}')"; post /webhooks/courier "$body" ;;
  *) echo "usage: $0 order <file> | courier <order_id> <status> [ndr_reason]"; exit 1 ;;
esac
