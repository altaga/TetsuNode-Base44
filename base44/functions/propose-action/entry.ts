import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { jsonError, jsonOk } from "../../shared/crypto.ts";

/**
 * Creates an Approval Gate request — nothing executes until resolve-approval.
 * Body: { device_id?, venue_id?, proposed_by?, action_type, title, evidence }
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

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const evidence =
    typeof body.evidence === "string" ? body.evidence.trim() : "";
  const actionType =
    typeof body.action_type === "string" ? body.action_type : "other";

  if (!title || !evidence) {
    return jsonError("title and evidence are required");
  }

  const allowed = ["shell", "config", "inventory", "spend", "remote", "other"];
  if (!allowed.includes(actionType)) {
    return jsonError(`action_type must be one of: ${allowed.join(", ")}`);
  }

  const proposedBy = ["agent", "operator", "system"].includes(
    String(body.proposed_by)
  )
    ? String(body.proposed_by)
    : "agent";

  const base44 = createClientFromRequest(req);
  const record = await base44.asServiceRole.entities.ApprovalRequest.create({
    venue_id: typeof body.venue_id === "string" ? body.venue_id : undefined,
    device_id: typeof body.device_id === "string" ? body.device_id : undefined,
    proposed_by: proposedBy,
    action_type: actionType,
    title: title.slice(0, 160),
    evidence: evidence.slice(0, 4000),
    status: "pending",
  });

  return jsonOk({ approval: record }, 201);
}
