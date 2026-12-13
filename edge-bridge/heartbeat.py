#!/usr/bin/env python3
"""Effisend OS edge bridge — dockerized, non-interfering heartbeat to Base44."""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request

DEVICE_ID = os.environ["DEVICE_ID"]
DEVICE_TOKEN = os.environ["DEVICE_TOKEN"]
APP_ID = os.environ.get("APP_ID", "6b178351d4f89ae6165b69af")
HEARTBEAT_URL = os.environ.get(
    "HEARTBEAT_URL",
    f"https://effisend-os-165b69af.base44.app/functions/device-heartbeat",
)
HEALTH_URL = os.environ.get("HEALTH_URL", "http://127.0.0.1:8000/v1/health")
INTERVAL_SEC = int(os.environ.get("INTERVAL_SEC", "60"))
AGENT_DID = os.environ.get("AGENT_DID", "tetsu:board:JetsonNano42A9BE61")


def cpu_pct() -> float:
    def sample():
        with open("/proc/stat", encoding="utf-8") as f:
            parts = f.readline().split()
        vals = list(map(int, parts[1:]))
        idle = vals[3] + vals[4]
        return idle, sum(vals)

    i1, t1 = sample()
    time.sleep(0.3)
    i2, t2 = sample()
    return round(100 * (1 - (i2 - i1) / max(t2 - t1, 1)), 1)


def mem_pct() -> float:
    mem: dict[str, int] = {}
    with open("/proc/meminfo", encoding="utf-8") as f:
        for line in f:
            k, v = line.split(":")[:2]
            mem[k.strip()] = int(v.strip().split()[0])
    total = mem.get("MemTotal", 1)
    avail = mem.get("MemAvailable", 0)
    return round(100 * (1 - avail / total), 1)


def health_note() -> str:
    try:
        with urllib.request.urlopen(HEALTH_URL, timeout=2) as r:
            h = json.loads(r.read().decode())
        net = h.get("starknet_network") or h.get("near_network") or "?"
        return (
            f"docker-bridge · {h.get('service', '?')} · "
            f"board={h.get('board_id', '?')} · net={net}"
        )[:500]
    except Exception as e:  # noqa: BLE001 — best-effort note
        return f"docker-bridge · health_unreachable ({type(e).__name__})"[:500]


def beat() -> None:
    body = {
        "device_id": DEVICE_ID,
        "token": DEVICE_TOKEN,
        "cpu_pct": cpu_pct(),
        "mem_pct": mem_pct(),
        "relay_state": "up",
        "agent_did": AGENT_DID,
        "telemetry_note": health_note(),
    }
    req = urllib.request.Request(
        HEARTBEAT_URL,
        data=json.dumps(body).encode(),
        headers={
            "Content-Type": "application/json",
            "X-App-Id": APP_ID,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), r.status, r.read()[:300].decode())
    except urllib.error.HTTPError as e:
        print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "HTTP", e.code, e.read()[:300].decode())
    except Exception as e:  # noqa: BLE001
        print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "ERR", type(e).__name__, e)


def main() -> None:
    print(
        json.dumps(
            {
                "bridge": "effisend-os-edge-bridge",
                "device_id": DEVICE_ID,
                "interval_sec": INTERVAL_SEC,
                "health_url": HEALTH_URL,
                "note": "host network; does not bind ports; leaves TetsuStark/ADesk alone",
            }
        )
    )
    while True:
        beat()
        time.sleep(INTERVAL_SEC)


if __name__ == "__main__":
    main()
