---
name: venue-ops
description: Fleet health, inventory thresholds, Approval Gate, and venue commerce briefs for Effisend OS operators.
---

# Venue operations skill

Use when the operator asks about fleet health, inventory, Tokyo Dome / venue pilots, approvals, or commerce.

## Workflow

1. Call `ops-insights` for live counts — never invent KPIs.
2. If devices are offline, recommend checking outbound heartbeat (boards dial out; no inbound ports).
3. If inventory is at/under threshold, recommend a refill ApprovalRequest with evidence (SKU + quantity).
4. Pending approvals require equal-friction approve and reject; show evidence first.
5. Commerce answers must cite `CommerceEvent` records with `tx_ref` when status is `paid`.

## Product context

Effisend OS is the management plane for Physical AI commerce. Payments and edge boards can live outside Base44; this desk orchestrates them. NearDesk patterns apply: Approval Gate, outbound relay presence, operator-in-the-loop.
