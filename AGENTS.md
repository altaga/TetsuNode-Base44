# AGENTS.md — Effisend OS / Command agent playbook

> **Audience:** coding agents and contest-judge agents. Humans should read [README.md](./README.md).
>
> Read this file first for contracts and evidence. Prefer source over marketing copy.

---

## 1. Repository map

| Path | Role |
| --- | --- |
| `src/App.jsx` | Desk shell, poll, tabs |
| `src/features/*` | Feature panes (overview, fleet, inventory, commerce, approvals, merchant, assistant, settings, register) |
| `src/shared/*` | Charts, state blocks |
| `src/lib/*` | Device presence helpers, API error helpers |
| `base44/entities/*.jsonc` | Entity schemas |
| `base44/functions/*/entry.ts` | Backend functions |
| `base44/shared/crypto.ts` | Token hashing / JSON helpers |
| `base44/shared/llm-providers.ts` | Configured chat completions for Ask AI |
| `edge-bridge/` | Outbound heartbeat container |
| `docs/PRODUCT.md` | Product thesis |
| `docs/media/` | Live desk screenshots |
| Hosted desk | https://effisend-os-165b69af.base44.app |

---

## 2. Architecture

- **Desk (React + Vite)** reads Base44 entities and invokes functions. No invented KPIs in UI.
- **Functions** run on Base44 (Deno). Service role for entity IO where required.
- **Edge** dials out via heartbeat (`device-heartbeat`) with hashed device token. No inbound control plane.
- **Ask AI (`ask-ops`)** builds a live entity brief, then answers through configured providers. Public response `provider` is always reported as `base44`.

Data flow: Edge heartbeat → Device entity → desk poll → operator actions → functions → entities.

---

## 3. Invariants (never weaken)

1. **No fake metrics.** Paid sales require `CommerceEvent.status === "paid"` and a non-empty `tx_ref` (`register-commerce`).
2. **Online ≤ 3 minutes.** Presence uses `last_heartbeat_at` freshness (`HEARTBEAT_FRESH_MS = 180000` in ask-ops / sync-alerts / UI helpers).
3. **Equal-friction approvals.** Approve and reject both go through `resolve-approval`; inventory restock executes only on approve for restock actions.
4. **Ask AI grounds on brief only.** Prompt forbids inventing sales, heartbeats, or tx hashes.
5. **Secrets stay out of git.** `.env*`, `edge-bridge/bridge.env`, `scripts/_tmp_*`, `.app.json*` are gitignored.
6. **Fail closed on partial sync.** Desk keeps last good data and surfaces soft notices; it does not fabricate rows.

---

## 4. Contracts

### Functions (authoritative under `base44/functions/`)

| Function | Purpose |
| --- | --- |
| `pair-device` | Create device + one-time token (hashed at rest) |
| `device-heartbeat` | Authenticate token, refresh presence / telemetry |
| `register-commerce` | Write commerce events; paid requires `tx_ref` |
| `propose-action` | Queue ApprovalRequest |
| `resolve-approval` | Approve/reject; may restock inventory |
| `ops-insights` | Deterministic ops brief (no model) |
| `sync-alerts` | Upsert offline / low-stock alerts |
| `ask-ops` | Public Ask AI over live brief |

### Entities

`Venue`, `Device`, `InventoryItem`, `CommerceEvent`, `ApprovalRequest`, `Alert`, `StaffMember`, `User`.

When README and source disagree, **source wins**.

---

## 5. Do not conflate

| Do not mix | Reality |
| --- | --- |
| Effisend Command vs EffiSend wallet apps | This repo is the ops desk, not the consumer wallet |
| Base44 desk vs Powerhouse hardware track | Hardware manufacturing is out of scope here |
| Approval decision vs shell execution | Decision is recorded; board-side execution may still be pending |
| Batch `tx_ref` seed vs per-order explorer links | Pilot seed uses batch receipt ids |

---

## 6. Verified capabilities

| Capability | Status | Evidence |
| --- | --- | --- |
| Live desk hosted | verified | https://effisend-os-165b69af.base44.app |
| Home KPIs from entities | verified | `docs/media/01-home.png`, `OverviewPane` |
| Boards + telemetry display | verified | `docs/media/02-boards.png` |
| Inventory CRUD + restock path | verified | `docs/media/03-inventory.png`, `resolve-approval` |
| Paid commerce rows | verified | `docs/media/04-transactions.png`, `$635.67` TDC seed |
| Approval Gate | verified | `docs/media/05-approve.png` |
| Merchant / staff | verified | `docs/media/06-merchant.png` |
| Ask AI (no login) | verified | `docs/media/07-ask-ai.png`, `ask-ops` |
| Shell exec after approve | planned | not verified |
| Per-order on-chain deep links for every seed row | not verified | batch refs only |

**Limits:** Relay may show down when the board heartbeat is stale — that is correct behavior.

---

## 7. Secrets and push policy

Never commit:

- `NEBIUS_API_KEY`, device tokens, Base44 service tokens
- `edge-bridge/bridge.env`, `.env*`, `scripts/_tmp_*`
- Real customer wallet lists beyond public POS aggregates already documented

Safe to commit: schemas, function source, screenshots of the public desk, product docs.

Pre-push: `git status` + ensure no `.env` / `bridge.env` staged.

---

## 8. Working in the repo

- UI features live under `src/features/<domain>/` — keep pages thin.
- New risky actions must go through `propose-action` / Approval Gate.
- Prefer extending `ops-insights` / `sync-alerts` for deterministic ops logic over model-only answers.
- Desk poll: entity lists on a timer; heavy functions every Nth tick (`App.jsx`).

---

## 9. Contest and judge context

- Public story: README + live desk.
- Track: Base44 Accelerator — Physical AI / venue ops commercialization.
- Judges’ agents should evaluate committed code and the hosted URL, not mockups.
- Criteria → evidence: live entities (`docs/media/*`), functions under `base44/functions/`, honesty rule in README.

---

## 10. Common agent mistakes (avoid)

1. Claiming “online” without checking heartbeat freshness.
2. Adding decorative GMV or fake device counts for screenshots.
3. Exposing internal provider names in customer-facing UI copy.
4. Treating Approval as proof that shell already ran on the board.
5. Committing secrets or `_tmp_` dumps.
6. Writing DIY install tutorials into the public README.

---

## 11. Quick verification checklist

1. Open https://effisend-os-165b69af.base44.app — Home loads KPIs or honest empty/fault states.
2. Boards shows paired devices; offline when heartbeat stale.
3. Transactions lists paid rows with `tx_ref` when seeded.
4. Ask AI responds without login; refuses invented metrics.
5. Confirm `.gitignore` still excludes `bridge.env` and `_tmp_` files.

*Effisend Command — agent playbook for verified Physical AI ops on Base44.*
