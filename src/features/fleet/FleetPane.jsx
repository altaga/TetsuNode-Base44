import {
  EmptyState,
  ErrorState,
  PaneHeader,
  SkeletonRows,
  StatusPill,
} from "@/shared/StateBlock";
import {
  KIND_LABEL,
  deriveDevicePresence,
  formatWhen,
} from "@/lib/deviceStatus";

function TelemetryBars({ cpu, mem }) {
  const c = Math.min(100, Math.max(0, Number(cpu) || 0));
  const m = Math.min(100, Math.max(0, Number(mem) || 0));
  return (
    <div className="min-w-[7.5rem] space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="mono w-7 text-[0.65rem] text-[var(--text-3)]">CPU</span>
        <div className="meter flex-1">
          <span style={{ width: `${c}%` }} />
        </div>
        <span className="mono tabular w-8 text-end text-[0.65rem] text-[var(--text-2)]">
          {cpu != null ? `${Math.round(c)}%` : "—"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="mono w-7 text-[0.65rem] text-[var(--text-3)]">MEM</span>
        <div className="meter flex-1">
          <span
            style={{
              width: `${m}%`,
              background: "var(--text-2)",
            }}
          />
        </div>
        <span className="mono tabular w-8 text-end text-[0.65rem] text-[var(--text-2)]">
          {mem != null ? `${Math.round(m)}%` : "—"}
        </span>
      </div>
    </div>
  );
}

export function FleetPane({
  loading,
  error,
  onRetry,
  devices,
  venues,
  inventory,
  onOpenRegister,
}) {
  if (loading) return <SkeletonRows rows={4} />;
  if (error && !devices?.length) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!devices?.length) {
    return (
      <>
        <PaneHeader
          index="02"
          title="Boards"
          subtitle="Each row is a real machine. Online means a heartbeat in the last 3 minutes."
        />
        <EmptyState
          title="Fleet is empty"
          body="Pair a cashier, dispenser, gachapon, or edge board."
          action={
            <button
              type="button"
              onClick={onOpenRegister}
              className="btn-accent"
            >
              Pair device
            </button>
          }
        />
      </>
    );
  }

  const venueName = (id) =>
    venues?.find((v) => v.id === id)?.name || "Unassigned";
  const online = devices.filter(
    (d) => deriveDevicePresence(d).label === "online"
  ).length;

  return (
    <div className="space-y-4">
      <PaneHeader
        index="02"
        title="Boards"
        subtitle={`${online} online · ${devices.length} paired`}
        action={
          <button type="button" onClick={onOpenRegister} className="btn-ghost">
            Add board
          </button>
        }
      />

      <div className="desk-table-wrap">
        <table className="desk-table min-w-[720px]">
          <thead>
            <tr>
              {["Device", "Presence", "Relay", "Telemetry", "Stock"].map(
                (h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {devices.map((d, idx) => {
              const presence = deriveDevicePresence(d);
              const stock = (inventory || []).filter(
                (i) => i.device_id === d.id
              );
              const low = stock.some(
                (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
              );
              const tone =
                presence.label === "online"
                  ? "ok"
                  : presence.label === "unpaired"
                    ? "neutral"
                    : "crit";
              return (
                <tr key={d.id}>
                  <td>
                    <div className="flex items-baseline gap-2">
                      <span className="spec-index">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--text-1)]">
                          {d.name}
                        </p>
                        <p className="mono mt-0.5 text-[0.65rem] uppercase tracking-wide text-[var(--text-3)]">
                          {KIND_LABEL[d.kind] || d.kind} ·{" "}
                          {venueName(d.venue_id)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span
                        className="live-dot"
                        data-state={
                          tone === "ok"
                            ? "up"
                            : tone === "crit"
                              ? "down"
                              : "unknown"
                        }
                        aria-hidden
                      />
                      <StatusPill tone={tone}>{presence.label}</StatusPill>
                    </div>
                    <p className="mono mt-1.5 text-[0.65rem] text-[var(--text-3)]">
                      HB {formatWhen(d.last_heartbeat_at)}
                    </p>
                  </td>
                  <td>
                    <StatusPill
                      tone={
                        presence.relay === "up"
                          ? "ok"
                          : presence.relay === "down"
                            ? "crit"
                            : "neutral"
                      }
                    >
                      {presence.relay}
                    </StatusPill>
                  </td>
                  <td>
                    <TelemetryBars cpu={d.cpu_pct} mem={d.mem_pct} />
                    {d.telemetry_note ? (
                      <p className="mono mt-1.5 max-w-[14rem] truncate text-[0.65rem] text-[var(--text-3)]">
                        {d.telemetry_note}
                      </p>
                    ) : null}
                  </td>
                  <td>
                    {stock.length === 0 ? (
                      <span className="mono text-[0.7rem] text-[var(--text-3)]">
                        No SKUs
                      </span>
                    ) : (
                      <StatusPill tone={low ? "warn" : "ok"}>
                        {stock.length} SKU{stock.length === 1 ? "" : "s"}
                        {low ? " · low" : ""}
                      </StatusPill>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
