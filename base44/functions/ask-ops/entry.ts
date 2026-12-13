import { createClientFromRequest } from "npm:@base44/sdk@0.8.40";
import { secrets } from "base44:runtime";
import { jsonError, jsonOk } from "../../shared/crypto.ts";
import {
  invokeConfiguredLlm,
  type LlmProvider,
} from "../../shared/llm-providers.ts";

const HEARTBEAT_FRESH_MS = 3 * 60 * 1000;
const MAX_QUESTION = 800;
const MAX_HISTORY = 8;

type ChatTurn = { role?: unknown; content?: unknown };

function parseInvokeLlm(raw: unknown): string {
  if (typeof raw === "string") return raw.trim();
  if (typeof raw === "object" && raw && "response" in raw) {
    return String((raw as { response: unknown }).response).trim();
  }
  return JSON.stringify(raw);
}

/**
 * Public Ask AI — no Base44 user login.
 * Grounds answers in live entities via configured model providers.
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

  const question =
    typeof body.question === "string" ? body.question.trim() : "";
  if (!question) return jsonError("question is required");
  if (question.length > MAX_QUESTION) {
    return jsonError(`question max ${MAX_QUESTION} characters`);
  }

  const historyRaw = Array.isArray(body.history) ? body.history : [];
  const history = (historyRaw as ChatTurn[])
    .slice(-MAX_HISTORY)
    .map((t) => {
      const role = t?.role === "assistant" ? "assistant" : "user";
      const content =
        typeof t?.content === "string" ? t.content.trim().slice(0, 1200) : "";
      return content ? { role, content } : null;
    })
    .filter(Boolean) as { role: string; content: string }[];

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
  const deviceRows = (devices || []).map((d) => {
    const t = d.last_heartbeat_at ? Date.parse(d.last_heartbeat_at) : NaN;
    const fresh = Number.isFinite(t) && now - t <= HEARTBEAT_FRESH_MS;
    return {
      id: d.id,
      name: d.name,
      kind: d.kind,
      status: d.status,
      venue_id: d.venue_id,
      last_heartbeat_at: d.last_heartbeat_at || null,
      online: fresh,
    };
  });
  const online = deviceRows.filter((d) => d.online);

  const paid = (commerce || []).filter((c) => c.status === "paid");
  const salesUsd = paid.reduce(
    (sum, c) => sum + (Number(c.amount_usd) || 0),
    0
  );
  const lowStock = (inventory || []).filter(
    (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
  );

  const brief = {
    generated_at: new Date().toISOString(),
    source: "live_entities",
    invented_metrics: false,
    summary: {
      venues: (venues || []).length,
      devices: deviceRows.length,
      online: online.length,
      open_alerts: (alerts || []).length,
      pending_approvals: (approvals || []).length,
      paid_events: paid.length,
      sales_usd: Number(salesUsd.toFixed(2)),
      low_stock_items: lowStock.length,
    },
    venues: (venues || []).map((v) => ({
      id: v.id,
      name: v.name,
      city: v.city,
      status: v.status,
    })),
    devices: deviceRows,
    open_alerts: (alerts || []).slice(0, 20).map((a) => ({
      id: a.id,
      severity: a.severity,
      message: a.message,
      device_id: a.device_id,
    })),
    pending_approvals: (approvals || []).slice(0, 20).map((a) => ({
      id: a.id,
      action_type: a.action_type,
      title: a.title,
      proposed_by: a.proposed_by,
    })),
    low_stock: lowStock.slice(0, 20).map((i) => ({
      label: i.label,
      quantity: i.quantity,
      threshold: i.threshold,
      unit: i.unit,
      device_id: i.device_id,
    })),
    recent_paid: paid.slice(0, 10).map((c) => ({
      amount_usd: c.amount_usd,
      device_id: c.device_id,
      created_date: c.created_date,
    })),
  };

  const historyBlock =
    history.length === 0
      ? "(none)"
      : history.map((t) => `${t.role}: ${t.content}`).join("\n");

  const prompt = `You are the Effisend OS ops desk assistant for physical venue commerce.
Answer the operator in plain language. Be concise.

Use ONLY the LIVE BRIEF JSON below. Never invent sales, heartbeats, tx hashes, or device status.
If the brief lacks the answer, say what is missing.
For risky actions (shell, config, spends), tell them to use Approve / propose-action — do not claim they ran.
Prefer Spanish if the operator wrote in Spanish; otherwise match their language.

LIVE BRIEF:
${JSON.stringify(brief)}

RECENT CHAT:
${historyBlock}

OPERATOR QUESTION:
${question}`;

  let answer = "";
  const errors: string[] = [];
  const hasExternal = Boolean(secrets.get("NEBIUS_API_KEY")?.trim());

  if (hasExternal) {
    try {
      const result = await invokeConfiguredLlm(secrets, prompt);
      answer = result.answer;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }

  if (!answer) {
    try {
      const raw = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        model: "gemini_3_8_flash",
      });
      answer = parseInvokeLlm(raw);
    } catch (e) {
      errors.push(
        `base44: ${e instanceof Error ? e.message : String(e)}`
      );
      if (!hasExternal) {
        try {
          const result = await invokeConfiguredLlm(secrets, prompt);
          answer = result.answer;
        } catch (e2) {
          errors.push(e2 instanceof Error ? e2.message : String(e2));
        }
      }
    }
  }

  if (!answer) {
    return jsonError(
      `Ask AI unavailable. ${errors.join(" | ") || "No model answered"}`,
      502
    );
  }

  return jsonOk({
    answer,
    provider: "base44" satisfies LlmProvider,
    brief_summary: brief.summary,
    generated_at: brief.generated_at,
  });
}
