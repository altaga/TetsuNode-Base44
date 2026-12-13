import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { jsonError, jsonOk } from "../../shared/crypto.ts";

const HEARTBEAT_FRESH_MS = 3 * 60 * 1000;

/**
 * Upsert open offline / inventory alerts from live entity state.
 * Idempotent: skips if a matching open alert already exists.
 * Heartbeat still resolves offline alerts when the board returns.
 */
export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST" && req.method !== "GET") {
    return jsonError("GET or POST only", 405);
  }

  const base44 = createClientFromRequest(req);
  const db = base44.asServiceRole.entities;

  const [devices, inventory, openAlerts] = await Promise.all([
    db.Device.list(-1),
    db.InventoryItem.list(-1),
    db.Alert.filter({ status: "open" }),
  ]);

  const now = Date.now();
  let created = 0;
  const open = openAlerts || [];

  const hasOpen = (kind: string, deviceId?: string, messageIncludes?: string) =>
    open.some((a) => {
      if (a.kind !== kind) return false;
      if (deviceId && a.device_id !== deviceId) return false;
      if (
        messageIncludes &&
        !String(a.message || "")
          .toLowerCase()
          .includes(messageIncludes.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

  for (const d of devices || []) {
    if (d.status === "unpaired") continue;
    const t = d.last_heartbeat_at ? Date.parse(d.last_heartbeat_at) : NaN;
    const stale = !Number.isFinite(t) || now - t > HEARTBEAT_FRESH_MS;
    if (!stale) continue;
    if (hasOpen("offline", d.id)) continue;

    await db.Alert.create({
      venue_id: d.venue_id || undefined,
      device_id: d.id,
      severity: "critical",
      kind: "offline",
      message: `Device "${d.name}" has no fresh heartbeat — treat relay as down.`,
      evidence: `last_heartbeat_at=${d.last_heartbeat_at || "never"}\nstatus=${d.status}\nrelay_state=${d.relay_state || "unknown"}`,
      status: "open",
    });
    created += 1;
  }

  for (const item of inventory || []) {
    const qty = Number(item.quantity);
    const thr = Number(item.threshold ?? 0);
    if (!(qty <= thr)) continue;
    const needle = item.label || item.sku || item.id;
    if (hasOpen("inventory", item.device_id, String(needle))) continue;

    const device = (devices || []).find((d) => d.id === item.device_id);
    await db.Alert.create({
      venue_id: item.venue_id || device?.venue_id || undefined,
      device_id: item.device_id,
      severity: "warn",
      kind: "inventory",
      message: `Low stock: "${item.label}" on ${device?.name || item.device_id} (${qty}/${thr} ${item.unit || "units"}).`,
      evidence: `sku=${item.sku || ""}\nquantity=${qty}\nthreshold=${thr}\nunit=${item.unit || "units"}`,
      status: "open",
    });
    created += 1;
  }

  // Resolve inventory alerts when stock recovered
  let resolved = 0;
  for (const a of open.filter((x) => x.kind === "inventory")) {
    const related = (inventory || []).filter(
      (i) => i.device_id === a.device_id
    );
    if (related.length === 0) continue;
    const stillLow = related.some((i) => {
      const low = Number(i.quantity) <= Number(i.threshold ?? 0);
      if (!low) return false;
      const msg = String(a.message || "").toLowerCase();
      return (
        msg.includes(String(i.label || "").toLowerCase()) ||
        (i.sku && msg.includes(String(i.sku).toLowerCase()))
      );
    });
    if (stillLow) continue;
    // If any low stock remains on device, keep alert; else resolve generic ones tied to recovered SKUs
    const anyLowOnDevice = related.some(
      (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
    );
    if (anyLowOnDevice) continue;
    await db.Alert.update(a.id, { status: "resolved" });
    resolved += 1;
  }

  return jsonOk({
    created,
    resolved,
    open_before: open.length,
  });
}
