export function SkeletonRows({ rows = 3 }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 border border-[var(--border-1)] bg-[var(--surface-1)]"
          style={{
            borderRadius: "var(--radius)",
            backgroundImage:
              "linear-gradient(90deg, transparent, color-mix(in oklch, var(--surface-2) 70%, transparent), transparent)",
            backgroundSize: "200% 100%",
            animation: "pulse 1.4s ease-in-out infinite",
          }}
        />
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action }) {
  return (
    <div className="hairline-panel px-6 py-12 text-center">
      <h3 className="display text-lg font-bold text-[var(--text-1)]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-2)]">
        {body}
      </p>
      {action ? (
        <div className="mt-5 flex justify-center">{action}</div>
      ) : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="border border-[color-mix(in_srgb,var(--crit)_40%,var(--border-1))] bg-[color-mix(in_srgb,var(--crit)_10%,var(--surface-2))] px-4 py-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <p className="mono text-[0.65rem] uppercase tracking-[0.08em] text-[var(--crit)]">
        Fault
      </p>
      <p className="mt-1 text-sm text-[var(--text-1)]">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="btn-ghost mt-3">
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function PaneHeader({ index, title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 max-w-2xl">
        <div className="flex items-baseline gap-2">
          {index ? <span className="spec-index">{index}</span> : null}
          <h1 className="display text-xl font-semibold tracking-tight text-[var(--text-1)] sm:text-[1.35rem]">
            {title}
          </h1>
        </div>
        {subtitle ? (
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-2)]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action || null}
    </div>
  );
}

export function StatusPill({ tone = "neutral", children }) {
  return (
    <span className="status-pill" data-tone={tone === "neutral" ? undefined : tone}>
      {children}
    </span>
  );
}
