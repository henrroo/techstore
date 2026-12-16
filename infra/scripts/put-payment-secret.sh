#!/usr/bin/env bash
# Copies the payment gateway settings (PAYMENT_*) from an env file into the
# techstore/payment-gateway secret created by the TechStoreData stack.
# Values go straight from the file to Secrets Manager: they are never printed.
#
# Usage: scripts/put-payment-secret.sh [path/to/.env]   (default: ../backend/.env)
set -euo pipefail

ENV_FILE="${1:-$(dirname "$0")/../../backend/.env}"
SECRET_ID="techstore/payment-gateway"

[ -f "$ENV_FILE" ] || { echo "Env file not found: $ENV_FILE" >&2; exit 1; }

umask 077
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

python3 - "$ENV_FILE" "$TMP" <<'PY'
import json, sys
keys = ["PAYMENT_API_URL", "PAYMENT_PUBLIC_KEY", "PAYMENT_PRIVATE_KEY",
        "PAYMENT_INTEGRITY_KEY", "PAYMENT_EVENTS_KEY"]
values = {}
for line in open(sys.argv[1], encoding="utf-8"):
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    if k.strip() in keys:
        values[k.strip()] = v.strip().strip('"').strip("'")
missing = [k for k in keys if not values.get(k)]
if missing:
    sys.exit("Missing in env file: " + ", ".join(missing))
json.dump(values, open(sys.argv[2], "w"))
print("Read " + ", ".join(keys))
PY

aws secretsmanager put-secret-value \
  --secret-id "$SECRET_ID" \
  --secret-string "file://$TMP" \
  --query 'VersionId' --output text >/dev/null
echo "Updated secret $SECRET_ID. Restart the API to load it: npm run restart:api"
