# Effisend OS / Command (Base44)

**AI operating layer for physical commerce** — deploy, monitor, and manage intelligent venue machines from one desk.

Built for the Base44 accelerator track as the commercialization plane for Effisend (Tokyo Dome City pilots) with NearDesk-style remote-agent operations (outbound presence, Approval Gate, fleet).

> **Live:** https://effisend-os-165b69af.base44.app  
> Editor: https://app.base44.com/apps/6b178351d4f89ae6165b69af

## Thesis

| Layer | Source | Role here |
| --- | --- | --- |
| Commerce + identity | EffiSend TDC | Venue payments / Face-ID wallet heritage; commerce events with `tx_ref` |
| Remote agents | NearDesk | Outbound-only boards, relay presence, Approval Gate with evidence |
| Management plane | Base44 | Fleet, inventory, ops assistant, SaaS desk |

**Not** a crypto-payments pitch. Positioning: Physical AI for venues.

## Desk tabs (Command MVP)

| Tab | Job |
| --- | --- |
| Home | Operations overview — KPIs, network chart, fleet ring, AI Operator |
| Boards | Device presence, relay, telemetry |
| Inventory | SKU CRUD + Create restock task → Approval Gate |
| Transactions | Real paid events (`register-commerce`, `tx_ref` required for paid) |
| Approve | Equal-friction; **inventory approve restocks SKUs** in Command |
| Merchant | Locations, staff, settled GMV per venue |
| Ask AI | `ask-ops` over live entities (no login) |
| Settings | Honesty rules + Effisend ops API surface |
| Add board | Via Merchant / Settings → pairing token |

## What is real today

- Venues, devices, alerts, inventory, commerce events, approvals — Base44 entities (no invented KPIs).
- `pair-device` → one-time token; `device-heartbeat` marks RELAY UP / online.
- AWS edge-bridge heartbeat → Remote TetsuNode (genuine edge data source).
- Approval Gate: `propose-action` + equal-friction `resolve-approval` (decision recorded; board execution is out of band).
- `ops-insights` + `sync-alerts` — deterministic brief; auto offline / low-stock alerts.
- `ask-ops` — LLM answers grounded in live entity brief only.
- TDC Pudgy Penguins pop-up settlements can be seeded via `scripts/seed-tdc-pudgy-commerce.mjs` (on-chain verified batch totals; POS wallets only in notes).

## TDC traction (public aggregates)

Pudgy Penguins pop-up at Tokyo Dome City (enXross DAO / Fracton), 24 Sep – 2 Oct 2026 (closed 26–27 Sep):

| Metric | Value |
| --- | --- |
| Paid orders | 20 |
| Settled volume | $635.67 (USDC + USDT) |
| Distinct paying wallets | 14 |
| Avg ticket | $31.78 |
| Solana / Ethereum / Base | $420.91 / $149.90 / $64.86 |

POS settlement wallets (public on-chain): Solana `8aB36…F1va`, EVM `0xAfDd…7456`. Customer payer addresses are not listed here.

## What is not claimed yet

- Full Jetson shell relay execution after Approve (decision only until a board poller exists).
- Per-order on-chain tx hashes in the desk (batch receipt ids used for pilot seed).
- Hardware manufacturing / TetsuNode supply chain (Powerhouse track).

## Local

```bash
npm install
npx base44 entities push -y
npx base44 functions deploy
npx base44 agents push
npx base44 deploy -y --build
```

Seed TDC commerce (idempotent by `tx_ref`):

```bash
Get-Content scripts/seed-tdc-pudgy-commerce.mjs | npx base44 exec --privileged
```

## Honesty rule

Empty states mean empty data. Paid volume requires `CommerceEvent` with `status=paid` and a real `tx_ref`. Online requires a fresh heartbeat (≤ 3 minutes).

See [docs/PRODUCT.md](docs/PRODUCT.md).
