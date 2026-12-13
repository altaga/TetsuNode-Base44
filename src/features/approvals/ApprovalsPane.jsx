import { useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  EmptyState,
  ErrorState,
  PaneHeader,
  SkeletonRows,
  StatusPill,
} from "@/shared/StateBlock";
import { formatWhen } from "@/lib/deviceStatus";

export function ApprovalsPane({
  loading,
  error,
  onRetry,
  approvals,
  devices,
  onChanged,
}) {
  const [busyId, setBusyId] = useState(null);
  const [localError, setLocalError] = useState("");

  const pending = (approvals || []).filter((a) => a.status === "pending");
  const recent = (approvals || [])
    .filter((a) => a.status !== "pending")
    .slice(0, 8);

  const decide = async (approvalId, decision) => {
    setBusyId(approvalId);
    setLocalError("");
    try {
      const res = await base44.functions.invoke("resolve-approval", {
        approval_id: approvalId,
        decision,
      });
      if (res?.data?.ok === false) {
        throw new Error(res.data.error || "Decision failed");
      }
      onChanged?.();
    } catch (e) {
      setLocalError(e?.message || "Could not record decision");
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <SkeletonRows rows={4} />;
  if (error && !(approvals?.length)) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  return (
    <div className="space-y-5">
      <PaneHeader
        index="05"
        title="Approve"
        subtitle="Equal friction. Inventory restocks apply in Command; shell stays board-side."
      />

      {localError ? (
        <ErrorState message={localError} onRetry={() => setLocalError("")} />
      ) : null}

      {pending.length === 0 ? (
        <EmptyState
          title="No pending approvals"
          body="Risky actions and restock tasks appear here with evidence before anything changes."
        />
      ) : (
        <ul className="space-y-3">
          {pending.map((a) => {
            const device = devices?.find((d) => d.id === a.device_id);
            return (
              <li key={a.id} className="hairline-panel overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4">
                  <div className="min-w-0 max-w-xl">
                    <p className="font-semibold text-[var(--text-1)]">
                      {a.title}
                    </p>
                    <p className="mono mt-1 text-[0.65rem] uppercase tracking-wide text-[var(--text-3)]">
                      {a.action_type} · {a.proposed_by}
                      {device ? ` · ${device.name}` : ""} ·{" "}
                      {formatWhen(a.created_date)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => decide(a.id, "rejected")}
                      className="btn-ghost min-w-[6rem]"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => decide(a.id, "approved")}
                      className="btn-accent min-w-[6rem]"
                    >
                      Approve
                    </button>
                  </div>
                </div>
                {a.evidence ? (
                  <details className="border-t border-[var(--border-1)]">
                    <summary className="cursor-pointer px-4 py-2.5 mono text-[0.7rem] uppercase tracking-wide text-[var(--text-2)]">
                      Evidence
                    </summary>
                    <pre className="mono max-h-40 overflow-auto border-t border-[var(--border-1)] bg-[var(--surface-1)] px-4 py-3 text-xs whitespace-pre-wrap text-[var(--text-1)]">
                      {a.evidence}
                    </pre>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {recent.length > 0 ? (
        <section>
          <h2 className="mb-2 display text-sm font-bold text-[var(--text-1)]">
            Recent decisions
          </h2>
          <ul className="divide-y divide-[var(--border-1)] border border-[var(--border-1)] bg-[var(--surface-2)]">
            {recent.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
              >
                <span className="text-[var(--text-1)]">{a.title}</span>
                <StatusPill
                  tone={a.status === "approved" ? "ok" : "crit"}
                >
                  {a.status}
                </StatusPill>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
