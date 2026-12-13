/** Real-data SVG charts — no invented series. */

export function NetworkSalesBars({ events }) {
  const paid = (events || []).filter((e) => e.status === "paid");
  const byNet = {};
  for (const e of paid) {
    const n = (e.network || "other").toLowerCase();
    byNet[n] = (byNet[n] || 0) + (Number(e.amount_usd) || 0);
  }
  const rows = Object.entries(byNet).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map(([, v]) => v), 1);

  if (rows.length === 0) {
    return (
      <p className="text-sm text-[var(--text-2)]">
        No paid settlements yet — chart fills from live CommerceEvent rows.
      </p>
    );
  }

  const w = 320;
  const h = 140;
  const pad = 8;
  const barW = Math.min(48, (w - pad * 2) / rows.length - 8);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full max-w-md"
      role="img"
      aria-label="Settled volume by network"
    >
      {rows.map(([name, val], i) => {
        const bh = ((h - 36) * val) / max;
        const x = pad + i * ((w - pad * 2) / rows.length) + 4;
        const y = h - 24 - bh;
        return (
          <g key={name}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(2, bh)}
              fill="var(--accent)"
              opacity={0.85}
            />
            <text
              x={x + barW / 2}
              y={h - 10}
              textAnchor="middle"
              fill="var(--text-3)"
              fontSize="9"
              fontFamily="var(--font-mono)"
            >
              {name.slice(0, 8)}
            </text>
            <text
              x={x + barW / 2}
              y={y - 4}
              textAnchor="middle"
              fill="var(--text-2)"
              fontSize="9"
              fontFamily="var(--font-mono)"
            >
              {val >= 100 ? `$${Math.round(val)}` : `$${val.toFixed(0)}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function FleetRing({ online, total }) {
  const t = Math.max(0, Number(total) || 0);
  const o = Math.max(0, Math.min(t, Number(online) || 0));
  const pct = t === 0 ? 0 : Math.round((100 * o) / t);
  const r = 36;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;

  return (
    <div className="flex items-center gap-4">
      <svg
        width="96"
        height="96"
        viewBox="0 0 96 96"
        role="img"
        aria-label={`${pct}% online`}
      >
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform="rotate(-90 48 48)"
        />
        <text
          x="48"
          y="52"
          textAnchor="middle"
          fill="var(--text-1)"
          fontSize="16"
          fontFamily="var(--font-display)"
          fontWeight="700"
        >
          {pct}%
        </text>
      </svg>
      <div>
        <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--text-2)]">
          Fleet online
        </p>
        <p className="display mt-1 text-2xl font-bold tabular text-[var(--text-1)]">
          {o}/{t}
        </p>
        <p className="mt-1 text-xs text-[var(--text-3)]">
          Fresh heartbeat ≤ 3 min
        </p>
      </div>
    </div>
  );
}
