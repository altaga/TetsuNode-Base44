import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { jsonError, jsonOk } from "../../shared/crypto.ts";

const HEARTBEAT_FRESH_MS = 3 * 60 * 1000;

/**
 * Deterministic ops brief from live entity data — no invented metrics.
 * Optional LLM polish is omitted so free-plan credits are not burned.
 */
export default async function (req: Request): Promise<Response> {
  const base44 = createClientFromRequest(req);
  const db = base44.asServiceRole.entities;

  const [venues, devices, alerts, approvals, commerce, inventory] =
    await Promise.all([
      db.Venue.list(-1),
      db.Device.list(-1),
      db.Alert.filter({ status: "open" }),
      db.ApprovalRequest.filter({ status: "pending" }),
      db.CommerceEvent.list(-1),
      db.InventoryItem.list(-1),
    ]);

  const now = Date.now();
  const online = (devices || []).filter((d) => {
    if (!d.last_heartbeat_at) return false;
    const t = Date.parse(d.last_heartbeat_at);
    return Number.isFinite(t) && now - t <= HEARTBEAT_FRESH_MS;
  });

  const paid = (commerce || []).filter((c) => c.status === "paid");
  const salesUsd = paid.reduce(
    (sum, c) => sum + (Number(c.amount_usd) || 0),
    0
  );

  const lowStock = (inventory || []).filter(
    (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
  );

  const recommendations: string[] = [];

  for (const item of lowStock) {
    const device = (devices || []).find((d) => d.id === item.device_id);
    recommendations.push(
      `Refill "${item.label}" on ${device?.name || item.device_id}: ${item.quantity}/${item.threshold} ${item.unit || "units"}.`
    );
  }

  for (const alert of alerts || []) {
    recommendations.push(`[${alert.severity}] ${alert.message}`);
  }

  for (const a of approvals || []) {
    recommendations.push(
      `Approval pending (${a.action_type}): ${a.title} — review evidence before approve/reject.`
    );
  }

  const stale = (devices || []).filter((d) => {
    if (d.status === "unpaired") return false;
    if (!d.last_heartbeat_at) return true;
    const t = Date.parse(d.last_heartbeat_at);
    return !Number.isFinite(t) || now - t > HEARTBEAT_FRESH_MS;
  });
  for (const d of stale) {
    recommendations.push(
      `Device "${d.name}" has no fresh heartbeat — treat relay as down until it dials out again.`
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      "No open alerts, pending approvals, or low-stock items. Fleet is quiet."
    );
  }

  return jsonOk({
    generated_at: new Date().toISOString(),
    source: "live_entities",
    invented_metrics: false,
    summary: {
      venues: (venues || []).length,
      devices: (devices || []).length,
      online: online.length,
      open_alerts: (alerts || []).length,
      pending_approvals: (approvals || []).length,
      paid_events: paid.length,
      sales_usd: Number(salesUsd.toFixed(2)),
      low_stock_items: lowStock.length,
    },
    recommendations,
  });
}
