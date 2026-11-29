# Cloud Builds and Icons Implementation Plan

> **For agentic workers:** execute tasks in order with failing tests first; use focused tests before a final full run.

**Goal:** Make all 44 Cloud Build/Fix entries complete and use accurate registered cloud/Kubernetes icons.

**Architecture:** Keep the existing `Problem` content model and simulator. Extend the cloud catalog with explicit playable architecture data, using brand IDs from `scripts/brand-catalog.mjs` where vendor context is real.

**Tech Stack:** TypeScript, React, Vitest, current deterministic simulator and generated brand registry.

**Spec:** `docs/superpowers/specs/2026-11-27-cloud-roadmaps-expert.md`

## Global Constraints
- Use existing component and brand registries; do not add dependencies.
- Keep generic components where vendor attribution would be misleading.
- Do not deploy or create external resources.

## Review Focus
- Every catalog-only Cloud item must actually have a valid solution and broken design, not just `playable: true`.
- Brand IDs must be present in `COMPONENT_MAP`, `BRAND_SPECS`, and `ICON_LOADERS` or inline/image icon registries.
- All solution edges must reference existing nodes and pass simulator checks.
- Each broken design must fail at least one requirement.
- Keep provider architectures technically plausible and avoid cross-provider substitutions.

### Task 1: Add Cloud catalog contract tests

**Files:**
- Test: `src/content/cloud-problems.test.ts` (or existing content test file if the unit test config excludes new test paths)
- Read: `src/content/problems-cloud.ts`, `src/sim/engine.ts`, `scripts/brand-catalog.mjs`

- [x] Assert `CLD0001`–`CLD0044` have requirements, solution, broken design, and playable status.
- [x] Assert each solution scores 100 and each broken design scores below 100.
- [x] Assert every branded node has a registered component definition and icon.
- [x] Run the focused test and confirm it fails on the current catalog-only entries.

### Task 2: Populate Cloud challenge architectures

**Files:**
- Modify: `src/content/problems-cloud.ts`
- Modify if an icon/service is missing: `scripts/brand-catalog.mjs`, then regenerate with `npm run gen:brand`

- [x] Replace the generic unplayable catalog mapping with explicit title-specific requirements, service hints, solutions, and broken designs for `CLD0013`–`CLD0044`.
- [x] Replace generic component IDs in `CLD0001`–`CLD0012` with appropriate registered branded/Kubernetes IDs where technically accurate.
- [x] Verify all solutions and broken designs against Task 1.

### Task 3: Verify Cloud Build/Fix UI

**Files:**
- Test: `tests/e2e/tracks-and-curriculum.e2e.ts` or a focused Cloud E2E test
- Read: `src/pages/ProblemPage.tsx`, `src/components/DesignCanvas.tsx`, `src/components/NodeGlyph.tsx`

- [x] Assert representative ID `CLD0036` renders Build and Fix routes with solution data and branded nodes.
- [x] Confirm registered icon definitions are valid through the brand catalog integrity test.

### Task 4: Run Cloud checks

- [x] Run focused Cloud unit/E2E tests and typecheck.
- [x] Contract test covers all 44 Cloud IDs; all passed.
