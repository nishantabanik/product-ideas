# Track Roadmaps Implementation Plan

> **For agentic workers:** execute tasks in order with failing tests first; use focused tests before a final full run.

**Goal:** Ensure roadmap navigation changes visible topics to only the selected track.

**Architecture:** Keep `groupsFor(track)` as the track-specific source of truth. Trace and correct the React Router query-state path if UI behavior diverges from the data function.

**Tech Stack:** TypeScript, React Router, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-cloud-roadmaps-expert.md`

## Global Constraints
- Keep all five track IDs and existing route structure.
- Do not duplicate or relabel content to mask incorrect track assignments.

## Review Focus
- Missing/unknown query parameters safely default to Software.
- Changing track after rendering does not retain stale guides or groups.
- Switching topic/role views does not accidentally retain or drop a selected track.
- Guides and their labs belong to the same track.
- Existing five-track nav labels remain visible and accessible.

### Task 1: Pin track isolation with tests

**Files:**
- Test: `src/content/index.test.ts` or existing `tests/e2e/tracks-and-curriculum.e2e.ts`
- Read: `src/content/index.ts`, `src/pages/Roadmaps.tsx`, `src/pages/Learning.tsx`

- [x] Assert every group returned by `groupsFor(track)` contains guides for that track only, and every guide’s labs match the same track.
- [x] Exercise `/roadmaps?track=<id>` and `/learn?track=<id>` for all five tracks, including unknown and missing values (existing E2E coverage).
- [x] Confirm track-specific routes are covered by regression tests.

### Task 2: Fix the router/data boundary

**Files:**
- Modify only the source file identified by the failing regression (`src/pages/Roadmaps.tsx`, `src/pages/Learning.tsx`, or `src/content/index.ts`)

- [x] Existing implementation already keeps track updates in the URL and derives groups from the validated `track`; no code change was needed.
- [x] Preserve role/topic navigation and unknown-track fallback.
- [x] Re-run focused tests; 60 E2E tests passed.

### Task 3: Verify interactive switching

- [x] Route-render regression checks confirm all five track route states render their matching content without mixed-track groups.
- [x] No source correction was needed after end-to-end verification.
