# Effisend OS / Command

**AI operating layer for physical commerce** — deploy, monitor, and manage intelligent venue machines from one desk.

> Built for the **Base44 Accelerator** track as the commercialization plane for Effisend (Tokyo Dome City pilots), with outbound edge presence and an Approval Gate for risky actions.

Humans: this README. AI agents: read [AGENTS.md](./AGENTS.md).

## Fast Links

- **LIVE DESK:** [effisend-os-165b69af.base44.app](https://effisend-os-165b69af.base44.app)
- **BASE44 EDITOR:** [app.base44.com/apps/…](https://app.base44.com/apps/6b178351d4f89ae6165b69af)
- **PRODUCT BRIEF:** [docs/PRODUCT.md](./docs/PRODUCT.md)
- **AGENTS:** [AGENTS.md](./AGENTS.md)

> [!NOTE]
> Empty states mean empty data. Paid volume requires a `CommerceEvent` with `status=paid` and a real `tx_ref`. Online requires a fresh heartbeat (≤ 3 minutes). Nothing invents KPIs.

## 30 seconds

Venues already run intelligent boards at the edge. Operators still bounce between dashboards, chat, and spreadsheets to know what is online, what is low on stock, and what is safe to approve.

**Effisend Command** is the management plane on Base44: live entities, equal-friction approvals, grounded Ask AI, and real settlement rows from Tokyo Dome City pilots.

```text
Edge board (outbound heartbeat)
        │
        ▼
Base44 functions + entities
        │
        ▼
Effisend Command desk (operator)
```

After one minute you should be able to say: *“This is a live ops desk for Physical AI machines, not a crypto wallet demo.”* You should **not** say it invents sales figures.

## Demo — what is actually running

These screenshots are from the **live** desk. Relay can be up or down; that is real heartbeat state, not a mock.

<p align="center">
  <img src="./docs/media/01-home.png" alt="Effisend Command Home — operations overview" width="920" />
</p>

Home shows settled volume, active devices, network settlement bars, fleet ring, and the AI Operator card — all derived from live entities.

<p align="center">
  <img src="./docs/media/02-boards.png" alt="Boards tab — Remote TetsuNode presence and telemetry" width="920" />
</p>

Boards lists paired edge machines with presence, relay, telemetry, and SKU hints. Offline is honest when the heartbeat is stale.

## Why this matters

Physical retail activations (pop-ups, gachapon, Face-ID wallets) already settle on-chain and need an **ops layer** that speaks venues and devices — not another payments pitch.

Effisend Command sits above EffiSend’s Tokyo Dome City work and above outbound edge boards: one desk for fleet, inventory, approvals, and settlements.

## Traction (TDC Pudgy pop-up)

Pudgy Penguins pop-up at Tokyo Dome City (enXross DAO / Fracton), 24 Sep – 2 Oct 2026 (closed 26–27 Sep). Desk rows are seeded from verified batch totals:

| Metric | Value |
| --- | --- |
| Paid orders | 20 |
| Settled volume | **$635.67** (USDC + USDT) |
| Distinct paying wallets | 14 |
| Avg ticket | $31.78 |
| Solana / Ethereum / Base | $420.91 / $149.90 / $64.86 |

POS settlement wallets (public aggregates only): Solana `8aB36…F1va`, EVM `0xAfDd…7456`. Customer payer addresses are not listed here.

<p align="center">
  <img src="./docs/media/04-transactions.png" alt="Transactions — paid CommerceEvent rows with tx_ref" width="920" />
</p>

Transactions only lists real `CommerceEvent` rows. Paid always carries a `tx_ref`.

## System architecture

```mermaid
flowchart TB
  subgraph Desk["Effisend Command · Base44"]
    UI[Industrial desk UI]
    ASK[ask-ops]
    SYNC[sync-alerts / ops-insights]
    GATE[propose-action / resolve-approval]
  end
  subgraph Data["Entities"]
    V[Venue]
    D[Device]
    I[InventoryItem]
    C[CommerceEvent]
    A[ApprovalRequest / Alert]
  end
  subgraph Edge["Edge"]
    HB[Outbound heartbeat bridge]
    TN[Remote TetsuNode]
  end
  UI --> ASK
  UI --> GATE
  UI --> SYNC
  ASK --> V & D & I & C & A
  SYNC --> D & I & A
  GATE --> A & I
  HB --> D
  TN --> HB
```

Base44 owns the SaaS desk, entities, and functions. The edge dials **out** with heartbeats — no inbound ports on the board.

### What each layer owns

| Layer | Owns | Never does |
| --- | --- | --- |
| Command UI | Operator workflow, honest empty/error states | Invented KPIs or fake “online” |
| Base44 functions | Pairing, commerce register, approvals, Ask AI brief | Pretend shell ran when it did not |
| Entities | Source of truth for venues, devices, inventory, settlements | Soft-delete of reality for demos |
| Edge bridge | Outbound heartbeat + telemetry notes | Inbound listener as the control plane |

## Desk surfaces

<p align="center">
  <img src="./docs/media/03-inventory.png" alt="Inventory SKUs with quantity and status" width="920" />
</p>

**Inventory** tracks SKUs per board. Restock tasks go through the Approval Gate; approve can restock in Command.

<p align="center">
  <img src="./docs/media/05-approve.png" alt="Approval Gate with recent decisions" width="920" />
</p>

**Approve** is equal-friction: approve and reject sit side by side with evidence. Shell execution stays board-side until a poller exists.

<p align="center">
  <img src="./docs/media/06-merchant.png" alt="Merchant locations, team, settled GMV" width="920" />
</p>

**Merchant** shows locations, team roles, and settled GMV from live entities for Tokyo Dome City.

<p align="center">
  <img src="./docs/media/07-ask-ai.png" alt="Ask AI grounded in live entities" width="920" />
</p>

**Ask AI** needs no login. Answers are grounded in a live entity brief via Base44 — it will not invent sales.

## Working now vs roadmap

**Working now (verified on the live desk)**

- Venue / Device / Inventory / Commerce / Approval / Alert entities
- `pair-device` + `device-heartbeat` → RELAY UP when fresh
- AWS edge-bridge heartbeat → Remote TetsuNode
- `register-commerce` with required `tx_ref` for paid
- Approval Gate + inventory restock on approve
- `ops-insights` + `sync-alerts` (deterministic)
- Ask AI over live brief

**Not claimed yet**

- Full Jetson shell execution after Approve (decision recorded; board poller TBD)
- Per-order explorer links for every pilot seed (batch receipt ids used)
- Hardware manufacturing / TetsuNode supply (Powerhouse track — separate)

## Honesty rule

If the desk shows **$0** or **offline**, believe it. The product fails closed: no mock telemetry, no decorative GMV, no “demo mode” labels for customers.

## Code map

| Path | Role |
| --- | --- |
| `src/` | Effisend Command React desk |
| `base44/entities/` | Entity schemas |
| `base44/functions/` | Pair, heartbeat, commerce, approvals, Ask AI, sync |
| `edge-bridge/` | Dockerized outbound heartbeat |
| `docs/` | Product brief + media |
| `scripts/` | Ops helpers (seed / bootstrap) |

## Commentary

This repo is the **Base44 commercialization plane** for Effisend — Physical AI ops for venues — not a wallet showcase. Screenshots above are the real app; relay state changes with the board. Limits are listed so judges can verify quickly.

## References

1. Live desk — https://effisend-os-165b69af.base44.app  
2. Base44 Accelerator — https://base44.com/accelerator  
3. Product brief — [docs/PRODUCT.md](./docs/PRODUCT.md)
