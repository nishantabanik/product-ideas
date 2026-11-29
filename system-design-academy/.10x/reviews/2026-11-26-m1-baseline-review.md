# M1 Baseline Review — `system-design-academy`

**Date:** 2026-11-26
**Reviewers:** QA Engineer + Security Engineer + Staff Engineer
**Scope:** Pre-M1 Codebase Audit & M1 Design Gate Check

## 1. Baseline Quality Gate Findings (`[DISCOVERED]`)

- **Build (`tsc -b && vite build`):** Exited 0; 2,671 modules bundled.
- **Lint (`rtk bypass npm run lint`):** Exited 0 with 0 errors and 22 pre-existing warnings in `DesignCanvas.tsx`, `GuidePage.tsx`, `Learning.tsx`, `ProblemPage.tsx`, `Settings.tsx`, `ThemeMenu`.
- **Unit Tests (`vitest run`):** 7 files, 205 tests passing:
  - `src/sim/engine.test.ts` (156 tests: 3 engine/integrity + 153 per-problem `solution === 100` & `broken < 100`)
  - `src/content/brand.test.ts` (7 tests: unique `COMPONENTS`, brand base inheritance, SVG icons)
  - `src/content/diagrams.test.ts` (6 tests: 1:1 `GUIDES` to `GUIDE_DIAGRAM` mapping)
  - `src/themes/themes.test.ts` (18 tests)
  - `src/ai/providers.test.ts` (11 tests)
  - `src/sim/diff.test.ts` (5 tests)
  - `src/ai/architect.test.ts` (2 tests)

## 2. Critical M1 Risks Mitigated

1. **Duplicate `eval-harness` Component Prevention:** `src/content/components.ts:42` and `src/content/icons.tsx:17` already define `eval-harness`. M1 adds only the 14 net-new component types to `components.ts`/`icons.tsx` and adds `CONFIG` entries for all 15 (`eval-harness` + 14 new) in `configs.ts`.
2. **Storage Key Continuity (`sda-v1`):** `ProblemPage.tsx` normalizes `storeKey` to `${p.id}:${mode}` so `/problems/FTS0001` shares saved Fix state with `/problems/SSA0001?mode=fix`.
3. **`diagrams.test.ts` 1:1 Guide-Diagram Invariant:** M1 keeps M2/M3 guide stub arrays empty (`[]`) so all 35 existing guides remain 100% covered until M2/M3 author matching `DIAGRAMS_*` and `GUIDE_DIAGRAM_*` entries.
4. **Security Baseline:** Anonymous `localStorage` (`sda-v1`) remains isolated; optional `auth` credentials and BYOK AI keys remain strictly client-side in M1 and are never logged or leaked into public exports.

## 3. Verdict

**APPROVED** to proceed with M1 implementation and `m1-foundation.test.ts` verification.
