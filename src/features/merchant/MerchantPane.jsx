import { useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  EmptyState,
  ErrorState,
  PaneHeader,
  SkeletonRows,
  StatusPill,
} from "@/shared/StateBlock";
import { formatUsd } from "@/lib/deviceStatus";

const ROLES = ["owner", "manager", "operator", "staff"];

export function MerchantPane({
  loading,
  error,
  onRetry,
  venues,
  devices,
  commerce,
  staff,
  onChanged,
  onOpenRegister,
}) {
  const [localError, setLocalError] = useState("");
  const [busy, setBusy] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState("operator");
  const [staffVenue, setStaffVenue] = useState("");

  const list = venues || [];
  const people = staff || [];

  const venueSales = (venueId) =>
    (commerce || [])
      .filter((c) => c.status === "paid" && c.venue_id === venueId)
      .reduce((s, c) => s + (Number(c.amount_usd) || 0), 0);

  const venueDevices = (venueId) =>
    (devices || []).filter((d) => d.venue_id === venueId).length;

  const addStaff = async (e) => {
    e.preventDefault();
    if (!staffName.trim()) return;
    setBusy("staff");
    setLocalError("");
    try {
      await base44.entities.StaffMember.create({
        name: staffName.trim(),
        email: staffEmail.trim() || undefined,
        role: staffRole,
        venue_id: staffVenue || list[0]?.id || undefined,
        status: "active",
      });
      setStaffName("");
      setStaffEmail("");
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not add staff");
    } finally {
      setBusy("");
    }
  };

  const setVenueStatus = async (venue, status) => {
    setBusy(venue.id);
    setLocalError("");
    try {
      await base44.entities.Venue.update(venue.id, { status });
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not update venue");
    } finally {
      setBusy("");
    }
  };

  const removeStaff = async (id) => {
    setBusy(id);
    try {
      await base44.entities.StaffMember.delete(id);
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not remove staff");
    } finally {
      setBusy("");
    }
  };

  if (loading) return <SkeletonRows rows={4} />;
  if (error && list.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  const totalPaid = (commerce || [])
    .filter((c) => c.status === "paid")
    .reduce((s, c) => s + (Number(c.amount_usd) || 0), 0);

  return (
    <div className="space-y-5">
      <PaneHeader
        index="06"
        title="Merchant"
        subtitle="Locations, team, and settled GMV from live entities."
        action={
          <button type="button" className="btn-ghost" onClick={onOpenRegister}>
            Add board
          </button>
        }
      />

      {localError ? (
        <ErrorState message={localError} onRetry={() => setLocalError("")} />
      ) : null}

      <section className="kpi-strip sm:grid-cols-3">
        {[
          { label: "Locations", value: String(list.length) },
          { label: "Team", value: String(people.length) },
          { label: "Settled GMV", value: formatUsd(totalPaid) },
        ].map((c) => (
          <div key={c.label} className="kpi-cell">
            <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
              {c.label}
            </p>
            <p className="display mt-1 text-2xl font-bold tabular text-[var(--text-1)]">
              {c.value}
            </p>
          </div>
        ))}
      </section>

      <section className="hairline-panel">
        <div className="border-b border-[var(--border-1)] px-4 py-3">
          <h2 className="display text-base font-bold text-[var(--text-1)]">
            Locations
          </h2>
        </div>
        {list.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No venues yet"
              body="Register a board to create a venue."
              action={
                <button
                  type="button"
                  className="btn-accent"
                  onClick={onOpenRegister}
                >
                  Add board
                </button>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-1)]">
            {list.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-start justify-between gap-3 px-4 py-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-[var(--text-1)]">
                      {v.name}
                    </p>
                    <StatusPill
                      tone={
                        v.status === "active"
                          ? "ok"
                          : v.status === "paused"
                            ? "warn"
                            : "neutral"
                      }
                    >
                      {v.status}
                    </StatusPill>
                  </div>
                  <p className="mono mt-1 text-[0.65rem] uppercase tracking-wide text-[var(--text-3)]">
                    {v.city || "—"}
                    {v.country ? `, ${v.country}` : ""} · {venueDevices(v.id)}{" "}
                    boards · {formatUsd(venueSales(v.id))}
                  </p>
                  {v.notes ? (
                    <p className="mt-2 max-w-xl text-sm text-[var(--text-2)]">
                      {v.notes}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["pilot", "active", "paused"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="btn-ghost min-h-9"
                      disabled={busy === v.id || v.status === s}
                      onClick={() => setVenueStatus(v, s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hairline-panel">
        <div className="border-b border-[var(--border-1)] px-4 py-3">
          <h2 className="display text-base font-bold text-[var(--text-1)]">
            Team
          </h2>
        </div>
        <form
          onSubmit={addStaff}
          className="form-grid border-b border-[var(--border-1)] p-4"
        >
          <label className="form-label">
            Name
            <input
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Email
            <input
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Role
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              className="field"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="form-label">
            Venue
            <select
              value={staffVenue || list[0]?.id || ""}
              onChange={(e) => setStaffVenue(e.target.value)}
              className="field"
            >
              {list.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <div className="span-2">
            <button
              type="submit"
              disabled={busy === "staff" || !staffName.trim()}
              className="btn-accent disabled:opacity-50"
            >
              {busy === "staff" ? "Adding…" : "Add team member"}
            </button>
          </div>
        </form>
        {people.length === 0 ? (
          <p className="px-4 py-4 text-sm text-[var(--text-2)]">
            No staff yet — add venue managers or operators.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-1)]">
            {people.map((p) => {
              const venue = list.find((v) => v.id === p.venue_id);
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium text-[var(--text-1)]">
                      {p.name}
                    </span>
                    <span className="mono ms-2 text-[0.65rem] uppercase text-[var(--text-3)]">
                      {p.role} · {venue?.name || "unassigned"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost min-h-9"
                    disabled={busy === p.id}
                    onClick={() => removeStaff(p.id)}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
