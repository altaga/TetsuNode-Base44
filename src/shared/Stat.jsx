export function Stat({ index, label, value, hint, tone }) {
  const valueColor =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "crit"
          ? "var(--crit)"
          : "var(--text-1)";

  return (
    <div className="hairline-panel px-3 py-2.5">
      <div className="flex items-baseline gap-2">
        {index ? <span className="spec-index">{index}</span> : null}
        <p className="mono text-[0.65rem] font-medium uppercase tracking-[0.08em] text-[var(--text-2)]">
          {label}
        </p>
      </div>
      <p
        className="display mt-1 text-[1.5rem] font-bold tabular leading-none tracking-tight"
        style={{ color: valueColor }}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1 mono text-[0.65rem] text-[var(--text-2)]">{hint}</p>
      ) : null}
    </div>
  );
}
