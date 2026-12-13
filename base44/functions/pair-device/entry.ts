import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import {
  sha256Hex,
  randomToken,
  jsonError,
  jsonOk,
} from "../../shared/crypto.ts";

/**
 * Registers or re-pairs a device. Returns the raw token ONCE.
 * Body: { name, kind, venue_id?, serial?, agent_did? }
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

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const kind = typeof body.kind === "string" ? body.kind : "other";
  const allowed = ["cashier", "dispenser", "gachapon", "edge_board", "other"];
  if (!name) return jsonError("name is required");
  if (!allowed.includes(kind)) {
    return jsonError(`kind must be one of: ${allowed.join(", ")}`);
  }

  const token = randomToken(24);
  const device_token_hash = await sha256Hex(token);

  const base44 = createClientFromRequest(req);
  const device = await base44.asServiceRole.entities.Device.create({
    name: name.slice(0, 120),
    kind,
    venue_id: typeof body.venue_id === "string" ? body.venue_id : undefined,
    serial:
      typeof body.serial === "string" ? body.serial.slice(0, 120) : undefined,
    agent_did:
      typeof body.agent_did === "string"
        ? body.agent_did.slice(0, 200)
        : undefined,
    device_token_hash,
    status: "unpaired",
    relay_state: "unknown",
  });

  return jsonOk(
    {
      device: {
        id: device.id,
        name: device.name,
        kind: device.kind,
        venue_id: device.venue_id,
        status: device.status,
      },
      token,
      warning:
        "Store this token on the board now. It is not shown again. Heartbeats must send device_id + token.",
    },
    201
  );
}
