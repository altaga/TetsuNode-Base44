import { useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  EmptyState,
  ErrorState,
  SkeletonRows,
} from "@/shared/StateBlock";
import {
  deriveDevicePresence,
  formatUsd,
} from "@/lib/deviceStatus";
import { FleetRing, NetworkSalesBars } from "@/shared/CommandCharts";

function HowItWorks({ onOpenRegister, onOpenApprovals, onOpenFleet }) {
  const steps = [
    {
      n: "1",
      title: "Board dials out",
      body: "Remote TetsuNode sends heartbeats. No inbound ports on the board.",
      action: { label: "See fleet", onClick: onOpenFleet },
    },
    {
      n: "2",
      title: "You approve risk",
      body: "Restocks and risky actions wait in Approve with evidence.",
      action: { label: "Open approvals", onClick: onOpenApprovals },
    },
    {
      n: "3",
      title: "Pair more machines",
      body: "Cashiers, dispensers, or edge boards get a one-time token.",
      action: { label: "Add a board", onClick: onOpenRegister },
    },
  ];

  return (
    <section className="hairline-panel">
      <div className="border-b border-[var(--border-1)] px-4 py-3">
        <h2 className="display text-base font-bold text-[var(--text-1)]">
          How this desk works
        </h2>
      </div>
      <ol className="divide-y divide-[var(--border-1)] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {steps.map((s) => (
          <li key={s.n} className="flex flex-col px-4 py-4">
            <span className="mono text-[0.7rem] text-[var(--text-3)]">
              {String(s.n).padStart(2, "0")}
            </span>
            <h3 className="mt-2 text-sm font-semibold text-[var(--text-1)]">
              {s.title}
            </h3>
            <p className="mt-1 flex-1 text-sm leading-relaxed text-[var(--text-2)]">
              {s.body}
            </p>
            <button
              type="button"
              onClick={s.action.onClick}
              className="btn-ghost mt-4 self-start"
            >
              {s.action.label}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function AiOperatorCard({
  inventory,
  devices,
  alerts,
  summary,
  onChanged,
  onOpenApprovals,
  onOpenInventory,
}) {
  const [busyId, setBusyId] = useState("");
  const [err, setErr] = useState("");
  const low = (inventory || []).filter(
    (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
  );
  const offline = (alerts || []).filter((a) => a.kind === "offline");
  const pending = summary?.pending_approvals || 0;
  const deviceName = (id) =>
    devices?.find((d) => d.id === id)?.name || id || "board";

  const restock = async (item) => {
    setBusyId(item.id);
    setErr("");
    try {
      const device = devices?.find((d) => d.id === item.device_id);
      const res = await base44.functions.invoke("propose-action", {
        device_id: item.device_id,
        venue_id: item.venue_id || device?.venue_id,
        proposed_by: "operator",
        action_type: "inventory",
        title: `Restock "${item.label}" before peak`,
        evidence: [
          `sku=${item.sku || "(none)"}`,
          `label=${item.label}`,
          `quantity=${item.quantity}`,
          `threshold=${item.threshold}`,
          `unit=${item.unit || "units"}`,
          `device=${device?.name || item.device_id}`,
          "",
          "AI Operator recommendation: restock before peak hours.",
        ].join("\n"),
      });
      if (res?.data?.ok === false) {
        throw new Error(res.data.error || "Restock task failed");
      }
      onChanged?.();
      onOpenApprovals?.();
    } catch (e) {
      setErr(e?.message || "Could not create restock task");
    } finally {
      setBusyId("");
    }
  };

  const quiet = low.length === 0 && offline.length === 0 && pending === 0;

  return (
    <section className="hairline-panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-1)] px-4 py-3">
        <div>
          <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-3)]">
            AI Operator
          </p>
          <h2 className="display mt-0.5 text-base font-bold text-[var(--text-1)]">
            {quiet ? "All clear" : "Needs attention"}
          </h2>
        </div>
        {pending > 0 ? (
          <button type="button" className="btn-accent" onClick={onOpenApprovals}>
            Review {pending} approval{pending === 1 ? "" : "s"}
          </button>
        ) : null}
      </div>

      {err ? (
        <p className="px-4 pt-3 text-sm text-[var(--crit)]">{err}</p>
      ) : null}

      {quiet ? (
        <div className="px-4 py-5">
          <p className="text-sm text-[var(--text-2)]">
            No low stock or offline boards. Fleet is quiet.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-1)]">
          {low.slice(0, 3).map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-4"
            >
              <div className="min-w-0 max-w-xl">
                <p className="text-sm font-semibold text-[var(--text-1)]">
                  {deviceName(item.device_id)} is low on “{item.label}”
                </p>
                <p className="mt-1 text-sm text-[var(--text-2)]">
                  Restock before peak ({item.quantity}/{item.threshold}{" "}
                  {item.unit || "units"}).
                </p>
              </div>
              <button
                type="button"
                className="btn-accent"
                disabled={busyId === item.id}
                onClick={() => restock(item)}
              >
                Create restock task
              </button>
            </li>
          ))}
          {offline.slice(0, 2).map((a) => (
            <li key={a.id} className="px-4 py-4 text-sm text-[var(--text-1)]">
              <span className="mono text-[0.65rem] uppercase tracking-wide text-[var(--crit)]">
                Offline
              </span>
              <p className="mt-1 text-[var(--text-2)]">{a.message}</p>
            </li>
          ))}
        </ul>
      )}

      {quiet ? null : (
        <div className="border-t border-[var(--border-1)] px-4 py-3">
          <button type="button" className="btn-ghost" onClick={onOpenInventory}>
            Inventory
          </button>
        </div>
      )}
    </section>
  );
}

export function OverviewPane({
  loading,
  error,
  onRetry,
  summary,
  devices,
  venues,
  alerts,
  inventory,
  commerce,
  onChanged,
  onOpenRegister,
  onOpenFleet,
  onOpenApprovals,
  onOpenInventory,
  onOpenCommerce,
}) {
  if (loading) return <SkeletonRows rows={4} />;
  if (error && (!summary || summary.devices === 0)) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!summary || summary.devices === 0) {
    return (
      <div className="space-y-4">
        <header className="max-w-2xl">
          <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-3)]">
            Overview
          </p>
          <h1 className="display mt-1 text-2xl font-semibold tracking-tight text-[var(--text-1)] sm:text-[1.75rem]">
            Connect a board
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">
            Pair an edge machine, watch heartbeats, approve risk. Live data only.
          </p>
        </header>
        <EmptyState
          title="No board connected yet"
          body="Register an edge machine. It dials out with a heartbeat and appears in Boards."
          action={
            <button
              type="button"
              onClick={onOpenRegister}
              className="btn-accent"
            >
              Register a board
            </button>
          }
        />
        <HowItWorks
          onOpenRegister={onOpenRegister}
          onOpenApprovals={onOpenApprovals}
          onOpenFleet={onOpenFleet}
        />
      </div>
    );
  }

  const primary =
    (devices || []).find((d) => deriveDevicePresence(d).label === "online") ||
    (devices || [])[0];
  const venue = venues?.find((v) => v.id === primary?.venue_id);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-3)]">
            Overview
          </p>
          <h1 className="display mt-1 text-2xl font-semibold tracking-tight text-[var(--text-1)] sm:text-[1.75rem]">
            Operations
          </h1>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            {venue?.name || "Venue"}
            {primary ? ` · ${primary.name}` : ""}
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={onOpenFleet}>
          Boards
        </button>
      </header>

      <section className="kpi-strip sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Settled volume",
            value: formatUsd(summary.sales_usd),
            hint: `${summary.paid_events} paid`,
          },
          {
            label: "Active devices",
            value: `${summary.online} / ${summary.devices}`,
            hint: "≤ 3 min heartbeat",
          },
          {
            label: "Transactions",
            value: String(summary.paid_events),
            hint: "Live settlements",
          },
          {
            label: "Waiting on you",
            value: String(summary.pending_approvals),
            hint: "Approval Gate",
          },
        ].map((c) => (
          <div key={c.label} className="kpi-cell">
            <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
              {c.label}
            </p>
            <p className="display mt-1 text-2xl font-bold tabular tracking-tight text-[var(--text-1)]">
              {c.value}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-3)]">{c.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="hairline-panel px-4 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="display text-base font-bold text-[var(--text-1)]">
              Settlement by network
            </h2>
            <button
              type="button"
              className="btn-ghost min-h-9"
              onClick={onOpenCommerce}
            >
              Transactions
            </button>
          </div>
          <div className="mt-3">
            <NetworkSalesBars events={commerce} />
          </div>
        </section>
        <section className="hairline-panel flex flex-col justify-center px-4 py-4">
          <FleetRing online={summary.online} total={summary.devices} />
        </section>
      </div>

      <AiOperatorCard
        inventory={inventory}
        devices={devices}
        alerts={alerts}
        summary={summary}
        onChanged={onChanged}
        onOpenApprovals={onOpenApprovals}
        onOpenInventory={onOpenInventory}
      />
    </div>
  );
}
