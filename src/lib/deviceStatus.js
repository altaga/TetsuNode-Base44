const FRESH_MS = 3 * 60 * 1000;

export function isHeartbeatFresh(iso, now = Date.now()) {
  if (!iso) return false;
  const t = Date.parse(iso);
  return Number.isFinite(t) && now - t <= FRESH_MS;
}

export function deriveDevicePresence(device, now = Date.now()) {
  if (!device) return { online: false, label: "unknown", relay: "unknown" };
  const fresh = isHeartbeatFresh(device.last_heartbeat_at, now);
  const relay = fresh
    ? device.relay_state === "down"
      ? "down"
      : "up"
    : device.status === "unpaired"
      ? "unknown"
      : "down";
  return {
    online: fresh,
    label: fresh ? "online" : device.status === "unpaired" ? "unpaired" : "offline",
    relay,
  };
}

export function formatUsd(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(v);
}

export function formatWhen(iso) {
  if (!iso) return "never";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(t);
}

export const KIND_LABEL = {
  cashier: "AI Cashier",
  dispenser: "Smart Dispenser",
  gachapon: "Gachapon",
  edge_board: "Edge Board",
  other: "Device",
};
