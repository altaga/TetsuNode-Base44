#!/usr/bin/env bash
# Real edge heartbeat for Effisend OS — reads live host metrics + TetsuStark /v1/health.
set -euo pipefail
CRED="${HOME}/.config/effisend-os/bridge.env"
# shellcheck disable=SC1090
source "$CRED"

cpu_pct="$(
python3 - <<'PY'
import time
def read():
    with open('/proc/stat') as f:
        parts=f.readline().split()
    vals=list(map(int,parts[1:])); idle=vals[3]+vals[4]; return idle, sum(vals)
i1,t1=read(); time.sleep(0.3); i2,t2=read()
print(round(100*(1-(i2-i1)/max(t2-t1,1)),1))
PY
)"
mem_pct="$(
python3 - <<'PY'
mem={}
with open('/proc/meminfo') as f:
    for line in f:
        k,v=line.split(':')[:2]; mem[k.strip()]=int(v.strip().split()[0])
total=mem.get('MemTotal',1); avail=mem.get('MemAvailable',0)
print(round(100*(1-avail/total),1))
PY
)"
health="$(curl -sS --max-time 2 http://127.0.0.1:8000/v1/health || true)"
note="kratos · TetsuStark"
if [[ -n "$health" ]]; then
  note="$(python3 - <<PY
import json
try:
  h=json.loads('''${health}''')
  print(f"kratos · {h.get('service','?')} · board={h.get('board_id','?')} · net={h.get('starknet_network','?')}")
except Exception:
  print("kratos · health-parse-failed")
PY
)"
fi

payload="$(python3 - <<PY
import json
print(json.dumps({
  "device_id": "${DEVICE_ID}",
  "token": "${DEVICE_TOKEN}",
  "cpu_pct": float("${cpu_pct}"),
  "mem_pct": float("${mem_pct}"),
  "relay_state": "up",
  "agent_did": "tetsu:board:JetsonNano42A9BE61",
  "telemetry_note": """${note}"""[:500],
}))
PY
)"

curl -sS --max-time 15 -X POST "$HEARTBEAT_URL" \
  -H "Content-Type: application/json" \
  -H "X-App-Id: ${APP_ID}" \
  -d "$payload"
echo
