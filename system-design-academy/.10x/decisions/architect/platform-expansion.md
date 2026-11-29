# Principal Architect Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `src/content/index.ts` aggregates guide modules and `PROBLEMS` (`src/content/problems.ts`).
- `src/content/diagrams.ts` enforces 1:1 guide-to-diagram mapping (`diagrams.test.ts`).
- `server/proxy.ts` provides a unified Fetch `Request -> Response | null` handler mounted on Vite, Cloudflare Workers/Pages, and Vercel.

## Architectural Decisions (M1–M5)
1. **ADR-001 (5-Track & Disjoint Barrels):** Expand `TrackId` to 5 tracks; introduce 14 M2/M3 barrel stubs; move `ConceptNode`/`ConceptEdge`/`ConceptDiagram` to `src/content/types.ts` (re-exported by `diagrams.ts`) to prevent circular imports.
2. **ADR-002 (Multi-Cloud Stages):** Separate `CloudProviderSpec` objects for `aws`, `azure`, `gcp` with `design`, `migration`, `landingZone`, and 6 `CloudStageSpec` entries.
3. **ADR-003 (Local-First & Monotonic Sync):** Preserve `sda-v1`; define deterministic `SyncSnapshot` + `mergeCloudSnapshot` invariants before M5 builds `/api/*`.
4. **ADR-004 (Labs, Slots & GitHub PoC):** Reuse `eval-harness`, add 14 net-new components in existing 6 categories, add `onFailedChecks` hook in `store.ts`, and expose `ProblemExtensions`, `SandboxExtensions`, and `ProfileExtensions` slots + 10 lazy routes.
