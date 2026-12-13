/**
 * Example outbound heartbeat for a paired Effisend OS device.
 * Usage:
 *   node scripts/heartbeat-example.mjs <device_id> <token> [functionsBaseUrl]
 *
 * functionsBaseUrl defaults to the published Base44 functions host for this app
 * once you know it from the dashboard / deploy output.
 */
const [deviceId, token, baseUrl] = process.argv.slice(2);

if (!deviceId || !token || !baseUrl) {
  console.error(
    "Usage: node scripts/heartbeat-example.mjs <device_id> <token> <functionsBaseUrl>"
  );
  process.exit(1);
}

const res = await fetch(`${baseUrl.replace(/\/$/, "")}/device-heartbeat`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    device_id: deviceId,
    token,
    cpu_pct: 18 + Math.random() * 20,
    mem_pct: 35 + Math.random() * 25,
    relay_state: "up",
    telemetry_note: "heartbeat-example.mjs",
  }),
});

const text = await res.text();
console.log(res.status, text);
