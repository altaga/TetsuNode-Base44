import { useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  EmptyState,
  ErrorState,
  PaneHeader,
  SkeletonRows,
  StatusPill,
} from "@/shared/StateBlock";

function isLow(item) {
  return Number(item.quantity) <= Number(item.threshold ?? 0);
}

export function InventoryPane({
  loading,
  error,
  onRetry,
  inventory,
  devices,
  venues,
  onChanged,
  onOpenApprovals,
}) {
  const [busyId, setBusyId] = useState("");
  const [localError, setLocalError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [label, setLabel] = useState("");
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [threshold, setThreshold] = useState("5");
  const [unit, setUnit] = useState("units");

  const list = inventory || [];
  const deviceList = devices || [];
  const deviceName = (id) =>
    deviceList.find((d) => d.id === id)?.name || "Unknown";
  const venueName = (id) => venues?.find((v) => v.id === id)?.name || "";

  const resetForm = () => {
    setLabel("");
    setSku("");
    setQuantity("10");
    setThreshold("5");
    setUnit("units");
    setShowForm(false);
  };

  const onCreate = async (e) => {
    e.preventDefault();
    if (!deviceId || !label.trim()) return;
    setBusyId("create");
    setLocalError("");
    try {
      const device = deviceList.find((d) => d.id === deviceId);
      await base44.entities.InventoryItem.create({
        device_id: deviceId,
        venue_id: device?.venue_id || undefined,
        label: label.trim(),
        sku: sku.trim() || undefined,
        quantity: Math.max(0, parseInt(quantity, 10) || 0),
        threshold: Math.max(0, parseInt(threshold, 10) || 0),
        unit: unit.trim() || "units",
      });
      resetForm();
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not add SKU");
    } finally {
      setBusyId("");
    }
  };

  const bumpQty = async (item, delta) => {
    setBusyId(item.id);
    setLocalError("");
    try {
      await base44.entities.InventoryItem.update(item.id, {
        quantity: Math.max(0, Number(item.quantity) + delta),
      });
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not update quantity");
    } finally {
      setBusyId("");
    }
  };

  const removeItem = async (item) => {
    setBusyId(item.id);
    setLocalError("");
    try {
      await base44.entities.InventoryItem.delete(item.id);
      onChanged?.();
    } catch (err) {
      setLocalError(err?.message || "Could not delete SKU");
    } finally {
      setBusyId("");
    }
  };

  const restockTask = async (item) => {
    setBusyId(`restock-${item.id}`);
    setLocalError("");
    try {
      const device = deviceList.find((d) => d.id === item.device_id);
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
          "Recommended: restock before peak hours.",
        ].join("\n"),
      });
      if (res?.data?.ok === false) {
        throw new Error(res.data.error || "Could not create restock task");
      }
      onChanged?.();
      onOpenApprovals?.();
    } catch (err) {
      setLocalError(err?.message || "Could not create restock task");
    } finally {
      setBusyId("");
    }
  };

  if (loading) return <SkeletonRows rows={4} />;
  if (error && list.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (deviceList.length === 0) {
    return (
      <>
        <PaneHeader
          index="03"
          title="Inventory"
          subtitle="Stock tracked per board."
        />
        <EmptyState
          title="No boards to attach SKUs"
          body="Pair a device first, then add inventory against it."
        />
      </>
    );
  }

  return (
    <div className="space-y-4">
      <PaneHeader
        index="03"
        title="Inventory"
        subtitle={`${list.filter(isLow).length} low · ${list.length} SKUs`}
        action={
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setShowForm((v) => !v);
              if (!deviceId && deviceList[0]) setDeviceId(deviceList[0].id);
            }}
          >
            {showForm ? "Cancel" : "Add SKU"}
          </button>
        }
      />

      {localError ? (
        <ErrorState message={localError} onRetry={() => setLocalError("")} />
      ) : null}

      {showForm ? (
        <form onSubmit={onCreate} className="hairline-panel form-grid p-4">
          <label className="form-label span-2">
            Device
            <select
              required
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="field"
            >
              <option value="">Select board</option>
              {deviceList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-label span-2">
            Label
            <input
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="field"
              placeholder="Gachapon capsules — blue"
            />
          </label>
          <label className="form-label">
            SKU
            <input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Unit
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Quantity
            <input
              type="number"
              min={0}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="field"
            />
          </label>
          <label className="form-label">
            Low threshold
            <input
              type="number"
              min={0}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="field"
            />
          </label>
          <div className="span-2">
            <button
              type="submit"
              disabled={busyId === "create" || !label.trim() || !deviceId}
              className="btn-accent disabled:opacity-50"
            >
              {busyId === "create" ? "Saving…" : "Save SKU"}
            </button>
          </div>
        </form>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          title="No SKUs yet"
          body="Add stock against a paired board. Low stock can open a restock approval."
          action={
            <button
              type="button"
              className="btn-accent"
              onClick={() => {
                setShowForm(true);
                if (!deviceId && deviceList[0]) setDeviceId(deviceList[0].id);
              }}
            >
              Add SKU
            </button>
          }
        />
      ) : (
        <div className="desk-table-wrap">
          <table className="desk-table min-w-[700px]">
            <thead>
              <tr>
                {["SKU / Label", "Board", "Qty", "Status", "Actions"].map(
                  (h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {list.map((item) => {
                const low = isLow(item);
                return (
                  <tr key={item.id}>
                    <td>
                      <p className="font-semibold text-[var(--text-1)]">
                        {item.label}
                      </p>
                      <p className="mono mt-0.5 text-[0.65rem] text-[var(--text-3)]">
                        {item.sku || "—"} · {item.unit || "units"}
                        {item.venue_id
                          ? ` · ${venueName(item.venue_id)}`
                          : ""}
                      </p>
                    </td>
                    <td>{deviceName(item.device_id)}</td>
                    <td>
                      <p className="tabular font-semibold">
                        {item.quantity}
                        <span className="mono ms-1 text-[0.65rem] font-normal text-[var(--text-3)]">
                          / ≤{item.threshold}
                        </span>
                      </p>
                      <div className="mt-1.5 flex gap-1">
                        <button
                          type="button"
                          className="btn-ghost min-h-9 px-2"
                          disabled={busyId === item.id}
                          onClick={() => bumpQty(item, -1)}
                        >
                          −1
                        </button>
                        <button
                          type="button"
                          className="btn-ghost min-h-9 px-2"
                          disabled={busyId === item.id}
                          onClick={() => bumpQty(item, 1)}
                        >
                          +1
                        </button>
                      </div>
                    </td>
                    <td>
                      <StatusPill tone={low ? "warn" : "ok"}>
                        {low ? "Low" : "OK"}
                      </StatusPill>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {low ? (
                          <button
                            type="button"
                            className="btn-accent min-h-9"
                            disabled={busyId === `restock-${item.id}`}
                            onClick={() => restockTask(item)}
                          >
                            Restock task
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn-ghost min-h-9"
                          disabled={busyId === item.id}
                          onClick={() => removeItem(item)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
