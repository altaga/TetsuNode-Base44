import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { jsonError, jsonOk } from "../../shared/crypto.ts";

function parseEvidenceField(evidence: string, key: string): string | null {
  const re = new RegExp(`^${key}=(.*)$`, "im");
  const m = evidence.match(re);
  return m ? m[1].trim() : null;
}

/**
 * Equal-friction approve / reject.
 * Inventory approvals: on approve, raise stock on the matching InventoryItem (cloud execution).
 * Shell/config/spend/remote: decision only — board must poll (executed_on_device false).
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

  const approvalId =
    typeof body.approval_id === "string" ? body.approval_id.trim() : "";
  const decision =
    body.decision === "approved" || body.decision === "rejected"
      ? body.decision
      : null;

  if (!approvalId || !decision) {
    return jsonError("approval_id and decision (approved|rejected) required");
  }

  const base44 = createClientFromRequest(req);
  const approvals = base44.asServiceRole.entities.ApprovalRequest;
  const existing = await approvals.get(approvalId);
  if (!existing) {
    return jsonError("Approval not found", 404);
  }
  if (existing.status !== "pending") {
    return jsonError(`Already ${existing.status}`, 409);
  }

  let executedOnDevice = false;
  let executionNote =
    "Decision recorded. Device-side shell/config/spend remains out of band.";
  const evidence = String(existing.evidence || "");

  if (decision === "approved" && existing.action_type === "inventory") {
    const label = parseEvidenceField(evidence, "label");
    const sku = parseEvidenceField(evidence, "sku");
    const deviceId =
      typeof existing.device_id === "string" ? existing.device_id : "";
    const thrRaw = parseEvidenceField(evidence, "threshold");
    const threshold = thrRaw != null ? Number(thrRaw) : 5;

    const items = deviceId
      ? await base44.asServiceRole.entities.InventoryItem.filter({
          device_id: deviceId,
        })
      : await base44.asServiceRole.entities.InventoryItem.list(-1);

    const match = (items || []).find((i) => {
      if (label && i.label === label) return true;
      if (sku && sku !== "(none)" && i.sku === sku) return true;
      return false;
    });

    if (match) {
      const restockTo = Math.max(
        Number(match.quantity) + Math.max(threshold, 5),
        threshold * 3
      );
      await base44.asServiceRole.entities.InventoryItem.update(match.id, {
        quantity: restockTo,
      });
      executedOnDevice = true;
      executionNote = `Inventory restock applied in Command: "${match.label}" → ${restockTo} ${match.unit || "units"}.`;
    } else {
      executionNote =
        "Approved, but no matching InventoryItem found to restock — add/fix SKU label in Inventory.";
    }
  }

  const updated = await approvals.update(approvalId, {
    status: decision,
    decided_at: new Date().toISOString(),
    decision_note: [
      typeof body.decision_note === "string"
        ? body.decision_note.slice(0, 400)
        : "",
      executionNote,
    ]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 500),
  });

  return jsonOk({
    approval: updated,
    executed_on_device: executedOnDevice,
    note: executionNote,
  });
}
