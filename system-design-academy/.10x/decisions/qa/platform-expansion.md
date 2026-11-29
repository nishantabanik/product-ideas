# QA Engineer Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- Baseline Vitest suite: 7 files, 205 passing tests (`npm test`), running in `node` environment (`vite.config.ts:8`).
- `npm run build` (`tsc -b && vite build`) and `rtk bypass npm run lint` (`oxlint`) run cleanly with 0 errors.

## M1 Quality Gate & Test Matrix (`src/content/m1-foundation.test.ts`)
1. **5-Track Registry:** Assert `TRACKS` has exact IDs `['software', 'ml', 'llm', 'agentic', 'cloud']` with non-empty names/shorts.
2. **Paired IDs & `broken` Designs:** Assert `PROBLEMS.length >= 153`, `id === buildId`, `fixId !== buildId`, unique disjoint `buildId`/`fixId` sets, `problemById` & `resolveProblemMode` resolution for both Build and Fix IDs, and non-empty `broken.nodes` on every `playable: true` problem.
3. **14 Net-New Components + `eval-harness`:** Assert all 15 exist in `COMPONENT_MAP`, have `CONFIG[type]` entries, resolve via `iconFor(type)`, and preserve unique `COMPONENTS` types (`brand.test.ts`).
4. **RoleRoadmaps & Company Packs:** Assert all 15 `ROLES` have valid metadata and 100% resolvable `guideSlugs`/`problemIds`, and all 8 `COMPANY_PACKS` (`meta`, `google`, `amazon`, `uber`, `stripe`, `netflix`, `microsoft`, `atlassian`) resolve every `problemId`.
5. **Store Hooks:** Assert `submit(id, score)` backward compatibility, `submit(id, score, checks)` firing `onFailedChecks` + deduplicating `srsAutoCards`, and `exportSnapshot()` + `mergeCloudSnapshot()` monotonic merging.
