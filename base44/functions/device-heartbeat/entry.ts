import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { sha256Hex, jsonError, jsonOk } from "../../shared/crypto.ts";

const ONLINE_WINDOW_MS = 3 * 60 * 1000;

/**
 * Board / machine heartbeat.
 * Body: { device_id, token, cpu_pct?, mem_pct?, telemetry_note?, relay_state?, agent_did? }
 * Auth: device pairing token (hashed against Device.device_token_hash).
 */
export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") {
    return jsonError("POST only", 405);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body");
  }

  const deviceId = typeof body.device_id === "string" ? body.device_id.trim() : "";
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!deviceId || !token) {
    return jsonError("device_id and token are required");
  }

  const base44 = createClientFromRequest(req);
  const devices = base44.asServiceRole.entities.Device;
  const device = await devices.get(deviceId);
  if (!device) {
    return jsonError("Device not found", 404);
  }
  if (!device.device_token_hash) {
    return jsonError("Device has no pairing token; register again", 403);
  }

  const hash = await sha256Hex(token);
  if (hash !== device.device_token_hash) {
    return jsonError("Invalid device token", 401);
  }

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    last_heartbeat_at: now,
    status: "online",
    relay_state:
      body.relay_state === "up" || body.relay_state === "down"
        ? body.relay_state
        : "up",
  };

  if (typeof body.cpu_pct === "number" && Number.isFinite(body.cpu_pct)) {
    patch.cpu_pct = Math.min(100, Math.max(0, body.cpu_pct));
  }
  if (typeof body.mem_pct === "number" && Number.isFinite(body.mem_pct)) {
    patch.mem_pct = Math.min(100, Math.max(0, body.mem_pct));
  }
  if (typeof body.telemetry_note === "string") {
    patch.telemetry_note = body.telemetry_note.slice(0, 500);
  }
  if (typeof body.agent_did === "string") {
    patch.agent_did = body.agent_did.slice(0, 200);
  }

  const updated = await devices.update(deviceId, patch);

  // Auto-resolve open offline alerts for this device
  const alerts = await base44.asServiceRole.entities.Alert.filter({
    device_id: deviceId,
    kind: "offline",
    status: "open",
  });
  for (const alert of alerts || []) {
    await base44.asServiceRole.entities.Alert.update(alert.id, {
      status: "resolved",
    });
  }

  return jsonOk({
    device: {
      id: updated.id,
      status: updated.status,
      relay_state: updated.relay_state,
      last_heartbeat_at: updated.last_heartbeat_at,
      online_window_ms: ONLINE_WINDOW_MS,
    },
  });
}
