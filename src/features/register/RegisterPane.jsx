import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { ErrorState, PaneHeader } from "@/shared/StateBlock";

const KINDS = [
  { value: "cashier", label: "AI Cashier" },
  { value: "dispenser", label: "Smart Dispenser" },
  { value: "gachapon", label: "Gachapon" },
  { value: "edge_board", label: "Edge Board (Jetson / TetsuNode)" },
  { value: "other", label: "Other" },
];

export function RegisterPane({ venues, onChanged }) {
  const [venueName, setVenueName] = useState("Tokyo Dome City");
  const [city, setCity] = useState("Tokyo");
  const [country, setCountry] = useState("Japan");
  const [selectedVenue, setSelectedVenue] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("edge_board");
  const [serial, setSerial] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tokenOnce, setTokenOnce] = useState(null);
  const [pairedId, setPairedId] = useState("");

  useEffect(() => {
    if (!selectedVenue && venues?.[0]?.id) {
      setSelectedVenue(venues[0].id);
    }
  }, [venues, selectedVenue]);

  const ensureVenue = async () => {
    if (selectedVenue) return selectedVenue;
    const v = await base44.entities.Venue.create({
      name: venueName.trim() || "Venue",
      city: city.trim() || undefined,
      country: country.trim() || undefined,
      status: "pilot",
      timezone: "Asia/Tokyo",
    });
    return v.id;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setTokenOnce(null);
    try {
      const venue_id = await ensureVenue();
      const res = await base44.functions.invoke("pair-device", {
        name: name.trim(),
        kind,
        venue_id,
        serial: serial.trim() || undefined,
      });
      const data = res?.data;
      if (!data?.ok) throw new Error(data?.error || "Pairing failed");
      setTokenOnce(data.token);
      setPairedId(data.device?.id || "");
      setName("");
      setSerial("");
      onChanged?.();
    } catch (err) {
      setError(err?.message || "Could not pair device");
    } finally {
      setBusy(false);
    }
  };

  const proposeConfigChange = async () => {
    if (!pairedId) {
      setError("Pair a device first, then propose a config change.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await base44.functions.invoke("propose-action", {
        device_id: pairedId,
        proposed_by: "operator",
        action_type: "config",
        title: "Raise inventory threshold for next event",
        evidence:
          "diff config.json\n- threshold: 5\n+ threshold: 12\n\nReason: weekend foot traffic; prevent stockout before refill.",
      });
      onChanged?.();
    } catch (err) {
      setError(err?.message || "Could not propose action");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PaneHeader
        title="Add board"
        subtitle="Creates a Device and a one-time pairing token. Boards dial out via device-heartbeat."
      />

      {error ? <ErrorState message={error} /> : null}

      <form onSubmit={onSubmit} className="hairline-panel form-grid p-5">
        {(venues || []).length === 0 ? (
          <>
            <label className="form-label span-2">
              Venue name
              <input
                required
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                className="field"
              />
            </label>
            <label className="form-label">
              City
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="field"
              />
            </label>
            <label className="form-label">
              Country
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="field"
              />
            </label>
          </>
        ) : (
          <label className="form-label span-2">
            Venue
            <select
              value={selectedVenue}
              onChange={(e) => setSelectedVenue(e.target.value)}
              className="field"
            >
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {v.city ? ` · ${v.city}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="form-label span-2">
          Device name
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Gachapon 01"
            className="field"
          />
        </label>

        <label className="form-label">
          Kind
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="field"
          >
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>

        <label className="form-label">
          Serial
          <input
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            className="field"
            placeholder="optional"
          />
        </label>

        <div className="span-2">
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="btn-accent disabled:opacity-50"
          >
            {busy ? "Pairing…" : "Pair device"}
          </button>
        </div>
      </form>

      {tokenOnce ? (
        <div className="hairline-panel px-4 py-4">
          <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-3)]">
            One-time token
          </p>
          <p className="mt-1 text-xs text-[var(--text-2)]">
            Hashed at rest — copy now; not shown again.
          </p>
          <pre className="mono mt-3 overflow-x-auto border border-[var(--border-1)] bg-[var(--surface-1)] p-3 text-xs">
            {tokenOnce}
          </pre>
          <p className="mono mt-2 text-xs text-[var(--text-3)]">
            device_id={pairedId}
          </p>
        </div>
      ) : null}

      <div className="hairline-panel px-4 py-4">
        <p className="text-sm font-medium text-[var(--text-1)]">
          Queue a config approval
        </p>
        <p className="mt-1 text-xs text-[var(--text-2)]">
          Creates a pending ApprovalRequest with a sample config diff.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={proposeConfigChange}
          className="btn-ghost mt-3"
        >
          Propose config change
        </button>
      </div>
    </div>
  );
}
