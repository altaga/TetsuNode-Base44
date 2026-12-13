/**
 * Seed Tokyo Dome City Pudgy Penguins pop-up settlements (Sep 24 – Oct 2, 2026).
 * Amounts and POS wallets verified on-chain (Solana / Ethereum / Base).
 * Receipt ids are pilot ledger batch refs — not invented GMV.
 *
 * Customer payer wallets are intentionally omitted (Effisend-RH public-docs rule).
 *
 * Run: Get-Content scripts/seed-tdc-pudgy-commerce.mjs | npx base44 exec --privileged
 */
const POS = {
  evm: "0xAfDd6F1608F20481aD8376AB36B5080B2Ad27456",
  solana: "8aB36Ty7d9TsbaDkFcU39dR4DaRA2gK6zu6bhYesF1va",
};

const venues = await base44.entities.Venue.list("-created_date", 50);
let venue = venues.find((v) => /tokyo dome/i.test(v.name || ""));
if (!venue) {
  venue = await base44.entities.Venue.create({
    name: "Tokyo Dome City",
    city: "Tokyo",
    country: "Japan",
    timezone: "Asia/Tokyo",
    status: "pilot",
    notes:
      "Pudgy Penguins pop-up · enXross DAO · Fracton · Sep 24–Oct 2 2026 (closed Sep 26–27)",
  });
}

const devices = await base44.entities.Device.list("-updated_date", 50);
const device =
  devices.find((d) => /tetsu|remote|edge/i.test(d.name || "")) || devices[0];

const existing = await base44.entities.CommerceEvent.list("-created_date", 100);
const hasRef = (ref) =>
  (existing || []).some((e) => String(e.tx_ref || "") === ref);

const batches = [
  {
    tx_ref: "tdc-pudgy-2026-09-solana-batch",
    amount_usd: 420.91,
    currency: "USDC",
    network: "solana",
    note: `TDC Pudgy Penguins pop-up · 11 paid orders · POS ${POS.solana} · USDC EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v · on-chain verified settlement batch`,
    paid_at: "2026-10-02T12:00:00.000Z",
  },
  {
    tx_ref: "tdc-pudgy-2026-09-ethereum-batch",
    amount_usd: 149.9,
    currency: "USD",
    network: "ethereum",
    note: `TDC Pudgy Penguins pop-up · 6 paid orders (USDC+USDT) · POS ${POS.evm} · USDC 0xA0b86991c6218b36c1D19D4a2e9Eb0cE3606eB48 · USDT 0xdAC17F958D2ee523a2206206994597C13D831ec7`,
    paid_at: "2026-10-02T12:00:00.000Z",
  },
  {
    tx_ref: "tdc-pudgy-2026-09-base-batch",
    amount_usd: 64.86,
    currency: "USDC",
    network: "base",
    note: `TDC Pudgy Penguins pop-up · 3 paid orders · POS ${POS.evm} · Base USDC · on-chain verified settlement batch`,
    paid_at: "2026-10-02T12:00:00.000Z",
  },
];

const created = [];
for (const b of batches) {
  if (hasRef(b.tx_ref)) {
    created.push({ tx_ref: b.tx_ref, skipped: true });
    continue;
  }
  const res = await base44.functions.invoke("register-commerce", {
    venue_id: venue.id,
    device_id: device?.id,
    amount_usd: b.amount_usd,
    currency: b.currency,
    network: b.network,
    tx_ref: b.tx_ref,
    status: "paid",
    paid_at: b.paid_at,
    note: b.note,
  });
  const data = res?.data || res;
  if (!data?.ok) {
    throw new Error(JSON.stringify(data || res));
  }
  created.push({
    tx_ref: b.tx_ref,
    event_id: data.event?.id,
    amount_usd: b.amount_usd,
  });
}

// Optional merch SKU on the live board if inventory empty for that device
if (device?.id) {
  const inv = await base44.entities.InventoryItem.filter({
    device_id: device.id,
  });
  const hasPudgy = (inv || []).some((i) => /pudgy|penguin|merch/i.test(i.label || ""));
  if (!hasPudgy) {
    await base44.entities.InventoryItem.create({
      device_id: device.id,
      venue_id: venue.id,
      sku: "TDC-PUDGY-MERCH",
      label: "Pudgy Penguins merch (TDC pop-up)",
      quantity: 12,
      threshold: 5,
      unit: "units",
    });
  }
}

console.log(
  JSON.stringify(
    {
      venue_id: venue.id,
      device_id: device?.id || null,
      total_published_usd: 635.67,
      orders: 20,
      created,
    },
    null,
    2
  )
);
