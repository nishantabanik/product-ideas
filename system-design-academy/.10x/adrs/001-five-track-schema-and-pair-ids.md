# ADR-001: Five-Track Schema, Disjoint Barrel Modules, and Paired Build/Fix Problem IDs

**Status:** Accepted
**Date:** 2026-11-26
**Feature:** platform-expansion
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
`system-design-academy` currently supports three tracks (`software`, `ml`, `llm`) across 35 guides and 153 problems, with Build and Fix modes living under a single `id` (`SSA0001`..`SSA0105`, `ML0001`..`ML0040`, `LLM0001`..`LLM0008`). Requirements R1 and R3 call for expanding to five first-class tracks (adding `agentic` and `cloud`), introducing `RoleRoadmap` and `CompanyPack` structures, and assigning paired Build/Fix IDs (`buildId`/`fixId`) across every playable problem while allowing parallel M2/M3 content authoring without merge conflicts.

## Decision
1. Expand `TrackId` in `src/content/types.ts` to `'software' | 'ml' | 'llm' | 'agentic' | 'cloud'` and register all 5 tracks in `TRACKS` (`src/content/index.ts`).
2. Add `buildId: string` and `fixId: string` to `Problem`, preserving `id === buildId` (`SSA*`/`FTS*`, `ML*`/`FTM*`, `LLM*`/`FTL*`, `AGT*`/`FTA*`, `CLD*`/`FTC*`).
3. Keep `problemById(idOrPairId): Problem | undefined` resolving `id`, `buildId`, and `fixId` while adding `resolveProblemMode(idOrPairId)` / `problemModeFor(idOrPairId, p)` so `ProblemPage.tsx` opens Fix mode on `/problems/:fixId` and normalizes `storeKey` to canonical `${p.id}:${mode}` (preserving `localStorage['sda-v1']` continuity).
4. Split M2/M3 curriculum additions into disjoint barrel stub modules (`guides-software-c.ts`, `guides-ml-extra.ts`, `guides-llm-extra.ts`, `guides-agentic.ts`, `guides-cloud.ts`, `problems-*-extra.ts`, `problems-agentic.ts`, `problems-cloud.ts`, `diagrams-extra.ts`, `diagrams-cloud.ts`, `cases.ts`, `cloud-providers.ts`) spread into `index.ts`, `problems.ts`, and `diagrams.ts`.
5. Define `RoleRoadmap` (`src/content/roles.ts`) and `CompanyPack` (`src/content/companies.ts`) referencing verified guide slugs and problem IDs with `availability` states (`'available' | 'partial' | 'coming-soon'`).

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Duplicate every problem as two separate `Problem` records (one Build, one Fix) | Direct 1:1 URL-to-record lookup | Doubles `PROBLEMS.length`, breaks `best[p.id]` progress tracking, duplicates 153 simulation specs | Pollutes catalog counts and fragments learner progress |
| Change `problemById` return type to `{ problem, mode }` | Single lookup helper | Breaks existing callers (`ProblemPage.tsx` `ReturnType<typeof problemById>`) | Unnecessary churn across callers and tests |
| Monolithic `guides.ts` / `problems.ts` edited by M2 & M3 | Fewer files | Guaranteed merge conflicts between M2 and M3 parallel workers | Violates modular write isolation |

## Consequences

### Positive
- Existing `best[p.id]`, `notes[p.id]`, `designs[p.id:mode]`, and 205 baseline tests remain 100% compatible.
- M2 (Software/ML/LLM/Agentic + Cases) and M3 (Cloud + Multi-Cloud) write to completely disjoint files.
- Learners can navigate directly via either `/problems/SSA0001` (Build) or `/problems/FTS0001` (Fix).

### Negative
- Slightly more barrel imports in `index.ts`, `problems.ts`, and `diagrams.ts`.
- M1 `agentic` and `cloud` tracks show empty-state cards on `/learn` and `/roadmaps` until M2/M3 populate their barrels.

### Risks
- **Invalid guide/problem references in `roles.ts` or `companies.ts`:** Mitigated by `m1-foundation.test.ts` validating every `guideSlugs` and `problemIds` entry against `guideBySlug` and `problemById`.
- **Guide-to-diagram mismatch (`diagrams.test.ts`):** Mitigated by keeping M2/M3 guide stub arrays empty in M1 and enforcing 1:1 `GUIDE_DIAGRAM` coverage per milestone.

## Dependencies
- `src/content/types.ts` contracts must stabilize in M1 before M2/M3/M4/M5 begin.
- Downstream `ProblemPage.tsx` and `TrackPage.tsx` rely on canonical `p.id` normalization.
