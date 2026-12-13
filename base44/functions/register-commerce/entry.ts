import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { jsonError, jsonOk } from "../../shared/crypto.ts";

/**
 * Registers a real commerce event (payment / failure / refund).
 * Rejects invented zero-evidence paid events without tx_ref when status=paid.
 * Body: { venue_id?, device_id?, amount_usd, currency?, network?, tx_ref?, status, paid_at?, note? }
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

  const amount =
    typeof body.amount_usd === "number" ? body.amount_usd : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0) {
    return jsonError("amount_usd must be a non-negative number");
  }

  const status = ["paid", "pending", "failed", "refunded"].includes(
    String(body.status)
  )
    ? String(body.status)
    : null;
  if (!status) {
    return jsonError("status must be paid|pending|failed|refunded");
  }

  const txRef = typeof body.tx_ref === "string" ? body.tx_ref.trim() : "";
  if (status === "paid" && !txRef) {
    return jsonError(
      "paid events require a real tx_ref (hash, receipt id, or payment intent)",
      422
    );
  }

  const base44 = createClientFromRequest(req);
  const event = await base44.asServiceRole.entities.CommerceEvent.create({
    venue_id: typeof body.venue_id === "string" ? body.venue_id : undefined,
    device_id: typeof body.device_id === "string" ? body.device_id : undefined,
    amount_usd: amount,
    currency:
      typeof body.currency === "string" ? body.currency.slice(0, 12) : "USD",
    network:
      typeof body.network === "string" ? body.network.slice(0, 40) : undefined,
    tx_ref: txRef || undefined,
    status,
    paid_at:
      typeof body.paid_at === "string"
        ? body.paid_at
        : status === "paid"
          ? new Date().toISOString()
          : undefined,
    note: typeof body.note === "string" ? body.note.slice(0, 500) : undefined,
  });

  return jsonOk({ event }, 201);
}
