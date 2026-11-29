# SDE Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `src/content/problems.ts` builds 153 problems via `build(list, track, prefix, width)` with all 153 already carrying `playable: true` and `broken`.
- `src/content/diagrams.ts` defines `ConceptNode`, `ConceptEdge`, `ConceptDiagram` and `CHAPTER_RULES`.
- `src/App.tsx` currently eager-loads all 11 existing pages.

## M1 Implementation Scope & Notes
1. **Types & Barrels:** Update `types.ts`, create 14 M2/M3 barrel stubs, add `buildId`/`fixId` in `problems.ts`, wire `DIAGRAMS_*` in `diagrams.ts`, expand `TRACKS` + `problemById`/`resolveProblemMode` in `index.ts`.
2. **Components & Configs:** Add 14 net-new components in `components.ts` + `icons.tsx` (without duplicating `eval-harness`), and add 15 `CONFIG` specs in `configs.ts`.
3. **Roadmaps & Packs:** Create `roles.ts` (15 roles across 5 families) and `companies.ts` (8 company interview packs).
4. **Store & UI:** Update `store.ts`, `Shared.tsx`, `Home.tsx`, `Learning.tsx`, `Roadmaps.tsx`, `TrackPage.tsx`, `Problems.tsx`, `ProblemPage.tsx`, `GuidePage.tsx`, `Sandbox.tsx`, `Profile.tsx`, `DesignCanvas.tsx`, `architect.ts`; add 3 extension slot files, 10 lazy route shells, and `App.tsx` routes + `CommandK`.
5. **Tech Debt Note:** M1 `agentic`/`cloud` track counts are 0 until M2/M3 populate their barrels; placeholder pages use a shared lightweight layout until M2–M5 replace them.
