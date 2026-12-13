# Effisend OS — product brief (Base44 · Dec 2026)

## One sentence

Effisend builds the AI operating layer for physical commerce, enabling venues and retailers to deploy and manage intelligent machines at scale.

## Blend

1. **EffiSend TDC** — Tokyo Dome City pilots, Face-ID wallet, multichain checkout, gachapon / merchandise activations.
2. **NearDesk** — remote agent desk: pair once, outbound relay, Approval Gate, fleet presence, operator HITL.
3. **Base44 application thesis** — Physical AI for commerce (not crypto payments as the headline); SaaS + device subscriptions; Japan validation / Mexico scale narrative secondary.

## MVP surfaces (Effisend Command)

| Tab | Job |
| --- | --- |
| Home | Live KPIs + AI Operator recommendations |
| Boards | Device presence, relay, telemetry, stock hints |
| Inventory | SKU tracking + restock → Approval Gate |
| Approve | Equal-friction approve/reject with evidence |
| Transactions | Real paid/pending/failed events only |
| Ask AI | `ask-ops` over live tools / entity brief |
| Add board | Venue + device pairing token |

## Architecture

```
Effisend Command (Base44 desk)
        │
        ▼
 pair / heartbeat / register-commerce / propose-action / ask-ops / sync-alerts
        │
        ▼
 Edge boards (TetsuNode / NearDesk outbound) + venue checkouts
```

## Revenue hypotheses (unvalidated)

- Device management $49–99 / device / month  
- Venue platform $299–999 / month  
- Installation / integration fees  
- Optional payment processing fee  

## Accelerator split

- **Base44** → Effisend commercialization / OS  
- **Powerhouse** → TetsuNode hardware (separate; not a hard dependency of the OS)
