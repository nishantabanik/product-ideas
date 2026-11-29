# CTO Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- React 19 + Vite 8 + TypeScript 7 + Tailwind v4 + `@xyflow/react` + Zustand 5 frontend.
- Existing 3 tracks (`software`, `ml`, `llm`), 35 guides, 153 playable problems, 92 generic components + branded AWS/Azure/GCP/CNCF catalog, and multi-target deployment (`server/proxy.ts` for Vite, Cloudflare Workers/Pages, Vercel Edge).

## Strategic Decisions (M1–M5)
1. **Build in-house across all 5 tracks:** Expand the deterministic simulator + interactive labs to `agentic` and `cloud` instead of embedding third-party static embeds.
2. **Multi-cloud parity (R2):** Model AWS, Azure, and Google Cloud as separate first-class curricula and stages (`ADR-002`) rather than one generic cloud overview.
3. **Hybrid local-first + optional cloud backend (R5):** Keep `localStorage` (`sda-v1`) as the default anonymous path (`ADR-003`) while enabling D1/in-memory accounts, sync, community, and GitHub PoC export for learners who opt in.
