import { PaneHeader } from "@/shared/StateBlock";

const API_SURFACE = [
  { name: "device-heartbeat", job: "Edge boards dial out with token + telemetry" },
  { name: "pair-device", job: "Issue one-time pairing token" },
  {
    name: "register-commerce",
    job: "Ingest settlements (tx_ref required for paid)",
  },
  { name: "propose-action", job: "Queue risky work behind Approval Gate" },
  {
    name: "resolve-approval",
    job: "Approve/reject — inventory restocks apply in Command",
  },
  { name: "ops-insights", job: "Deterministic live brief" },
  { name: "sync-alerts", job: "Upsert offline / low-stock alerts" },
  { name: "ask-ops", job: "LLM grounded in live entities only" },
];

export function SettingsPane({ summary, onOpenRegister }) {
  return (
    <div className="space-y-5">
      <PaneHeader
        index="08"
        title="Settings"
        subtitle="Honesty rules and the Effisend ops API surface on Base44."
      />

      <section className="kpi-strip sm:grid-cols-2 lg:grid-cols-4">
        {[
          [
            "Boards",
            `${summary?.online ?? 0}/${summary?.devices ?? 0}`,
          ],
          ["Alerts", String(summary?.open_alerts ?? 0)],
          ["Approvals", String(summary?.pending_approvals ?? 0)],
          ["Paid events", String(summary?.paid_events ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="kpi-cell">
            <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
              {k}
            </p>
            <p className="display mt-1 text-xl font-bold tabular text-[var(--text-1)]">
              {v}
            </p>
          </div>
        ))}
      </section>

      <section className="hairline-panel px-4 py-4">
        <h2 className="display text-base font-bold text-[var(--text-1)]">
          Honesty
        </h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-2)]">
          <li>Online = heartbeat in the last 3 minutes.</li>
          <li>
            Paid sales require a real <span className="mono">tx_ref</span>.
          </li>
          <li>Empty Inventory / Alerts mean empty data.</li>
          <li>
            Inventory approve restocks SKUs in Command; shell stays board-side.
          </li>
        </ul>
      </section>

      <section className="hairline-panel">
        <div className="border-b border-[var(--border-1)] px-4 py-3">
          <h2 className="display text-base font-bold text-[var(--text-1)]">
            Ops API
          </h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            Desk → Base44 functions → entities / edge.
          </p>
        </div>
        <ul className="divide-y divide-[var(--border-1)]">
          {API_SURFACE.map((f) => (
            <li key={f.name} className="px-4 py-3">
              <p className="mono text-[0.75rem] text-[var(--text-1)]">
                {f.name}
              </p>
              <p className="mt-0.5 text-sm text-[var(--text-2)]">{f.job}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="hairline-panel flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div>
          <h2 className="display text-base font-bold text-[var(--text-1)]">
            Pair another machine
          </h2>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            One-time token, then the board dials out.
          </p>
        </div>
        <button
          type="button"
          className="btn-accent"
          onClick={onOpenRegister}
        >
          Add board
        </button>
      </section>
    </div>
  );
}
