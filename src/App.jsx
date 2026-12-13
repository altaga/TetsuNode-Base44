import { useCallback, useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { OverviewPane } from "@/features/overview/OverviewPane";
import { FleetPane } from "@/features/fleet/FleetPane";
import { InventoryPane } from "@/features/inventory/InventoryPane";
import { ApprovalsPane } from "@/features/approvals/ApprovalsPane";
import { CommercePane } from "@/features/commerce/CommercePane";
import { MerchantPane } from "@/features/merchant/MerchantPane";
import { AssistantPane } from "@/features/assistant/AssistantPane";
import { SettingsPane } from "@/features/settings/SettingsPane";
import { RegisterPane } from "@/features/register/RegisterPane";
import { isHeartbeatFresh } from "@/lib/deviceStatus";
import { friendlyDeskError, isRateLimited } from "@/lib/apiErrors";

const TABS = [
  { id: "overview", label: "Home", index: "01" },
  { id: "fleet", label: "Boards", index: "02" },
  { id: "inventory", label: "Inventory", index: "03" },
  { id: "commerce", label: "Transactions", index: "04" },
  { id: "approvals", label: "Approve", index: "05" },
  { id: "merchant", label: "Merchant", index: "06" },
  { id: "assistant", label: "Ask AI", index: "07" },
  { id: "settings", label: "Settings", index: "08" },
];

const TAB_IDS = [...TABS.map((t) => t.id), "register"];

/** Entity lists only — keep under Base44 public-app quotas. */
const POLL_MS = 45_000;
/** After a 429, cool down harder than the normal tick. */
const POLL_BACKOFF_MS = 120_000;
/** sync-alerts + ops-insights are expensive; run every Nth tick. */
const HEAVY_EVERY = 3;

function initialTab() {
  try {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TAB_IDS.includes(t)) return t;
  } catch {
    /* ignore */
  }
  return "overview";
}

export default function App() {
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [softNotice, setSoftNotice] = useState("");
  const [venues, setVenues] = useState([]);
  const [devices, setDevices] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [commerce, setCommerce] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [staff, setStaff] = useState([]);
  const [insights, setInsights] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const hasData = useRef(false);
  const pollMs = useRef(POLL_MS);
  const timerRef = useRef(null);
  const tickCount = useRef(0);
  const inFlight = useRef(false);

  const scheduleNext = useCallback((fn) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(fn, pollMs.current);
  }, []);

  const refresh = useCallback(async (opts) => {
    // Ignore DOM events from onClick={refresh}; only honor explicit { heavy: true }.
    const heavy = Boolean(opts && typeof opts === "object" && opts.heavy);
    if (inFlight.current) return;
    inFlight.current = true;
    if (hasData.current) setRefreshing(true);
    else setLoading(true);
    try {
      const jobs = [
        base44.entities.Venue.list("-created_date"),
        base44.entities.Device.list("-updated_date"),
        base44.entities.Alert.filter({ status: "open" }),
        base44.entities.ApprovalRequest.list("-created_date"),
        base44.entities.CommerceEvent.list("-created_date"),
        base44.entities.InventoryItem.list("-updated_date"),
        base44.entities.StaffMember.list("-created_date").catch(() => []),
      ];

      // Heavy functions: first load + every HEAVY_EVERY ticks (not every poll).
      if (heavy || !hasData.current) {
        jobs.push(
          base44.functions.invoke("ops-insights", {}).catch(() => null),
          base44.functions.invoke("sync-alerts", {}).catch(() => null)
        );
      }

      const results = await Promise.allSettled(jobs);

      const failed = results.filter((r) => r.status === "rejected");
      const rateHit = failed.some((r) => isRateLimited(r.reason));
      const allFailed = failed.length === results.length;

      if (results[0].status === "fulfilled") setVenues(results[0].value || []);
      if (results[1].status === "fulfilled") setDevices(results[1].value || []);
      if (results[2].status === "fulfilled") setAlerts(results[2].value || []);
      if (results[3].status === "fulfilled")
        setApprovals(results[3].value || []);
      if (results[4].status === "fulfilled")
        setCommerce(results[4].value || []);
      if (results[5].status === "fulfilled")
        setInventory(results[5].value || []);
      if (results[6].status === "fulfilled") setStaff(results[6].value || []);

      if (results[7]?.status === "fulfilled") {
        const insightRes = results[7].value;
        setInsights(insightRes?.data?.ok ? insightRes.data : null);
      }

      // Only re-read alerts when sync actually wrote something.
      const syncRes =
        results[8]?.status === "fulfilled" ? results[8].value : null;
      if (syncRes?.data?.ok && Number(syncRes.data.created || 0) > 0) {
        try {
          const refreshed = await base44.entities.Alert.filter({
            status: "open",
          });
          setAlerts(refreshed || []);
        } catch {
          /* keep */
        }
      }

      if (failed.length === 0) {
        setError("");
        setSoftNotice("");
        pollMs.current = POLL_MS;
        setLastSync(new Date());
        hasData.current = true;
      } else if (hasData.current && !allFailed) {
        setError("");
        setSoftNotice(
          rateHit
            ? "Sync slowed — rate limit. Keeping last good data."
            : "Partial sync — some feeds lagged."
        );
        if (rateHit) pollMs.current = POLL_BACKOFF_MS;
        setLastSync(new Date());
      } else if (hasData.current && allFailed) {
        setError("");
        setSoftNotice(friendlyDeskError(failed[0]?.reason));
        pollMs.current = rateHit ? POLL_BACKOFF_MS : POLL_MS;
      } else {
        setSoftNotice("");
        setError(friendlyDeskError(failed[0]?.reason));
        if (rateHit) pollMs.current = POLL_BACKOFF_MS;
      }
    } catch (e) {
      if (hasData.current) {
        setError("");
        setSoftNotice(friendlyDeskError(e));
        if (isRateLimited(e)) pollMs.current = POLL_BACKOFF_MS;
      } else {
        setSoftNotice("");
        setError(friendlyDeskError(e));
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      // Hidden tabs must not burn quota.
      if (typeof document !== "undefined" && document.hidden) {
        scheduleNext(tick);
        return;
      }
      tickCount.current += 1;
      const heavy = tickCount.current === 1 || tickCount.current % HEAVY_EVERY === 0;
      await refresh({ heavy });
      if (!cancelled) scheduleNext(tick);
    };
    tick();

    const onVis = () => {
      if (cancelled || document.hidden) return;
      // Resume promptly when the desk is visible again.
      if (timerRef.current) clearTimeout(timerRef.current);
      tick();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [refresh, scheduleNext]);

  const onlineCount = devices.filter((d) =>
    isHeartbeatFresh(d.last_heartbeat_at)
  ).length;

  const summary = insights?.summary || {
    venues: venues.length,
    devices: devices.length,
    online: onlineCount,
    open_alerts: alerts.length,
    pending_approvals: approvals.filter((a) => a.status === "pending").length,
    paid_events: commerce.filter((c) => c.status === "paid").length,
    sales_usd: commerce
      .filter((c) => c.status === "paid")
      .reduce((s, c) => s + (Number(c.amount_usd) || 0), 0),
    low_stock_items: inventory.filter(
      (i) => Number(i.quantity) <= Number(i.threshold ?? 0)
    ).length,
  };

  const relayUp = onlineCount > 0;

  return (
    <div className="desk-shell">
      <header className="desk-header">
        <div className="desk-frame desk-header__bar">
          <div className="flex min-w-0 items-center">
            <div className="desk-header__brand">
              <span className="desk-header__brand-name">Effisend</span>
              <span className="desk-header__brand-mark">Command</span>
            </div>
            <div
              className="desk-header__meta"
              title={
                relayUp
                  ? "At least one fresh heartbeat"
                  : "No fresh heartbeats"
              }
            >
              <span
                className="live-dot"
                data-state={relayUp ? "up" : "down"}
                aria-hidden
              />
              <span className="mono text-[0.7rem] uppercase tracking-[0.06em] text-[var(--text-2)]">
                Relay {relayUp ? "up" : "down"}
              </span>
              <span className="mono tabular text-[0.7rem] text-[var(--text-3)]">
                {summary.online}/{summary.devices}
              </span>
            </div>
          </div>

          <div className="desk-header__utils">
            {softNotice ? (
              <span
                className="hidden max-w-[12rem] truncate mono text-[0.65rem] text-[var(--warn)] lg:inline"
                title={softNotice}
              >
                {softNotice}
              </span>
            ) : lastSync ? (
              <span className="hidden mono text-[0.65rem] text-[var(--text-3)] md:inline tabular">
                {lastSync.toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => refresh({ heavy: true })}
              disabled={loading || refreshing}
              className="btn-ghost"
            >
              {refreshing ? "Sync…" : "Refresh"}
            </button>
          </div>
        </div>

        {softNotice ? (
          <div className="desk-frame border-b border-[var(--border-1)] py-1.5 lg:hidden">
            <p role="status" className="mono text-[0.7rem] text-[var(--warn)]">
              {softNotice}
            </p>
          </div>
        ) : null}

        <nav aria-label="Desk sections" className="desk-frame desk-nav">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="nav-tab"
              aria-current={tab === t.id ? "page" : undefined}
            >
              <span className="spec-index">{t.index}</span>
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="desk-frame py-5 sm:py-6">
        {tab === "overview" ? (
          <OverviewPane
            loading={loading}
            error={error}
            onRetry={refresh}
            summary={summary}
            recommendations={insights?.recommendations}
            devices={devices}
            venues={venues}
            alerts={alerts}
            inventory={inventory}
            commerce={commerce}
            onChanged={refresh}
            onOpenRegister={() => setTab("register")}
            onOpenFleet={() => setTab("fleet")}
            onOpenApprovals={() => setTab("approvals")}
            onOpenInventory={() => setTab("inventory")}
            onOpenCommerce={() => setTab("commerce")}
          />
        ) : null}
        {tab === "fleet" ? (
          <FleetPane
            loading={loading}
            error={error}
            onRetry={refresh}
            devices={devices}
            venues={venues}
            inventory={inventory}
            onOpenRegister={() => setTab("register")}
          />
        ) : null}
        {tab === "inventory" ? (
          <InventoryPane
            loading={loading}
            error={error}
            onRetry={refresh}
            inventory={inventory}
            devices={devices}
            venues={venues}
            onChanged={refresh}
            onOpenApprovals={() => setTab("approvals")}
          />
        ) : null}
        {tab === "commerce" ? (
          <CommercePane
            loading={loading}
            error={error}
            onRetry={refresh}
            events={commerce}
            devices={devices}
            venues={venues}
            onChanged={refresh}
          />
        ) : null}
        {tab === "approvals" ? (
          <ApprovalsPane
            loading={loading}
            error={error}
            onRetry={refresh}
            approvals={approvals}
            devices={devices}
            onChanged={refresh}
          />
        ) : null}
        {tab === "merchant" ? (
          <MerchantPane
            loading={loading}
            error={error}
            onRetry={refresh}
            venues={venues}
            devices={devices}
            commerce={commerce}
            staff={staff}
            onChanged={refresh}
            onOpenRegister={() => setTab("register")}
          />
        ) : null}
        {tab === "assistant" ? <AssistantPane /> : null}
        {tab === "settings" ? (
          <SettingsPane
            summary={summary}
            onOpenRegister={() => setTab("register")}
          />
        ) : null}
        {tab === "register" ? (
          <RegisterPane venues={venues} onChanged={refresh} />
        ) : null}
      </main>

      <footer className="desk-frame border-t border-[var(--border-1)] pb-8 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="mono text-[0.65rem] uppercase tracking-[0.06em] text-[var(--text-3)]">
            Effisend Command · live entities only
          </p>
          <span className="kbd">
            {softNotice ? "2m backoff" : "45s poll"}
          </span>
        </div>
      </footer>
    </div>
  );
}
