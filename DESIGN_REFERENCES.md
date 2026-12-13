# Design references — Effisend OS

## Named direction
**NearDesk Ops Mirror + Operator Briefing** — cool near-black desk (`#090A0D`), mint `#00EC97`, Home reads as a human briefing (status → board → snapshot → how it works), not a KPI maze. Tabs use plain verbs (Home / Boards / Approve / Sales / Ask AI / Add board).

## References
1. **NearDesk** (`neardesk.vercel.app` + `apps/web/src/app/globals.css`) — canonical desk tokens, telemetry bar, fleet panel, Approval Gate language.
2. **Oxide Web Console** — tonal surfaces, 1px borders, tight corners, tabular nums.
3. **Mercury** — dense tables, header-integrated controls, semantic color only for live state.

## Craft patterns applied
- NearDesk hex token map as semantic aliases
- Subtle mint radial wash behind hero chrome (landing-grade, restrained)
- Pill nav with mint active border (NearDesk header language)
- Continuous vertical rails at low opacity white
- Spec indices + mono metadata
- Asymmetric 1.4fr / 1fr overview split
- Equal-friction Approval Gate actions
