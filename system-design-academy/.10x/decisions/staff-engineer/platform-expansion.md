# Staff Engineer Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `ProblemPage.tsx:21,119,155` relies on `ReturnType<typeof problemById>` returning `Problem | undefined`.
- `src/content/components.ts:42` and `src/content/icons.tsx:17` already define `eval-harness`; `brand.test.ts:32` enforces unique component `type`s.
- `store.ts:125` defines `submit(id, score)` and tests call `useApp.setState(...)` with partial objects (`providers.test.ts:19`).

## Standards & Patterns (M1–M5)
1. **Type imports & syntax:** Use `import type` everywhere for types; never use TS `enum` or parameter properties.
2. **Paired ID compatibility:** Keep `problemById(idOrPairId)` returning `Problem | undefined` (matching `id`, `buildId`, or `fixId`) and export `resolveProblemMode(idOrPairId)` + `problemModeFor(idOrPairId, p)` alongside it.
3. **No duplicate `eval-harness`:** Add only the 14 net-new components to `components.ts`/`icons.tsx`; supply `CONFIG` entries for all 15 in `configs.ts`.
4. **Unused params in M1 slots:** Prefix unused props (`_props`) in M1 null-rendering extension slots so `noUnusedParameters` passes with zero warnings.
