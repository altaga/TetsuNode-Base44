import { useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  EmptyState,
  ErrorState,
  PaneHeader,
  SkeletonRows,
  StatusPill,
} from "@/shared/StateBlock";
import { formatUsd, formatWhen } from "@/lib/deviceStatus";

export function CommercePane({
  loading,
  error,
  onRetry,
  events,
  devices,
  venues,
  onChanged,
}) {
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [status, setStatus] = useState("paid");
  const [txRef, setTxRef] = useState("");
  const [network, setNetwork] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [note, setNote] = useState("");

  const list = events || [];
  const deviceList = devices || [];

  if (loading) return <SkeletonRows rows={4} />;
  if (error && list.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  const paid = list.filter((e) => e.status === "paid");
  const total = paid.reduce((s, e) => s + (Number(e.amount_usd) || 0), 0);

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setLocalError("");
    try {
      const device = deviceList.find((d) => d.id === deviceId);
      const res = await base44.functions.invoke("register-commerce", {
        amount_usd: Number(amount),
        currency: currency.trim() || "USD",
        status,
        tx_ref: txRef.trim() || undefined,
        network: network.trim() || undefined,
        device_id: deviceId || undefined,
        venue_id: device?.venue_id || venues?.[0]?.id || undefined,
        note: note.trim() || undefined,
      });
      if (res?.data?.ok === false) {
        throw new Error(res.data.error || "Could not register settlement");
      }
      setAmount("");
      setTxRef("");
      setNetwork("");
      setNote("");
      setShowForm(false);
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not register settlement");
    } finally {
      setBusy(false);
    }
  };

  const toneFor = (s) =>
    s === "paid" ? "ok" : s === "failed" ? "crit" : s === "pending" ? "warn" : "neutral";

  return (
    <div className="space-y-4">
      <PaneHeader
        index="04"
        title="Transactions"
        subtitle="Live CommerceEvent rows only — paid needs a real tx_ref."
        action={
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setShowForm((v) => !v);
              if (!deviceId && deviceList[0]) setDeviceId(deviceList[0].id);
            }}
          >
            {showForm ? "Cancel" : "Log settlement"}
          </button>
        }
      />

      {localError ? (
        <ErrorState message={localError} onRetry={() => setLocalError("")} />
      ) : null}

      {showForm ? (
        <form onSubmit={onSubmit} className="hairline-panel form-grid p-4">
          <p className="span-2 text-sm text-[var(--text-2)]">
            Do not invent settlements. Paste a receipt id or on-chain hash for
            paid events.
          </p>
          <label className="form-label">
            Amount (USD)
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Currency
            <input
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="field"
            >
              <option value="paid">paid</option>
              <option value="pending">pending</option>
              <option value="failed">failed</option>
              <option value="refunded">refunded</option>
            </select>
          </label>
          <label className="form-label">
            Network
            <input
              value={network}
              onChange={(e) => setNetwork(e.target.value)}
              className="field"
              placeholder="solana / ethereum / base…"
            />
          </label>
          <label className="form-label span-2">
            tx_ref {status === "paid" ? "(required)" : "(optional)"}
            <input
              required={status === "paid"}
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              className="field"
              placeholder="receipt id or tx hash"
            />
          </label>
          <label className="form-label span-2">
            Device
            <select
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="field"
            >
              <option value="">Unassigned</option>
              {deviceList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-label span-2">
            Note
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="field"
            />
          </label>
          <div className="span-2">
            <button
              type="submit"
              disabled={busy || amount === ""}
              className="btn-accent disabled:opacity-50"
            >
              {busy ? "Saving…" : "Register settlement"}
            </button>
          </div>
        </form>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          body="Paid volume appears when a real CommerceEvent is registered with a tx_ref."
          action={
            <button
              type="button"
              className="btn-accent"
              onClick={() => setShowForm(true)}
            >
              Log settlement
            </button>
          }
        />
      ) : (
        <>
          <div className="kpi-strip sm:grid-cols-2">
            <div className="kpi-cell">
              <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
                Settled volume
              </p>
              <p className="display mt-1 text-3xl font-bold tabular tracking-tight">
                {formatUsd(total)}
              </p>
            </div>
            <div className="kpi-cell">
              <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
                Events
              </p>
              <p className="display mt-1 text-3xl font-bold tabular tracking-tight">
                {paid.length}
                <span className="ms-2 text-base font-medium text-[var(--text-3)]">
                  paid / {list.length}
                </span>
              </p>
            </div>
          </div>

          <div className="desk-table-wrap">
            <table className="desk-table min-w-[640px]">
              <thead>
                <tr>
                  {["When", "Amount", "Status", "Network", "Ref", "Device"].map(
                    (h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {list.map((e) => {
                  const device = devices?.find((d) => d.id === e.device_id);
                  return (
                    <tr key={e.id}>
                      <td className="mono text-[0.75rem] text-[var(--text-2)]">
                        {formatWhen(e.paid_at || e.created_date)}
                      </td>
                      <td className="tabular font-medium">
                        {formatUsd(e.amount_usd)}{" "}
                        <span className="text-xs text-[var(--text-3)]">
                          {e.currency}
                        </span>
                      </td>
                      <td>
                        <StatusPill tone={toneFor(e.status)}>
                          {e.status}
                        </StatusPill>
                      </td>
                      <td className="text-[var(--text-2)]">
                        {e.network || "—"}
                      </td>
                      <td className="mono max-w-[11rem] truncate text-[0.7rem] text-[var(--text-2)]">
                        {e.tx_ref || "—"}
                      </td>
                      <td>{device?.name || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
