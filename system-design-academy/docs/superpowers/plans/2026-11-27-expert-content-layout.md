# Expert Content and Layout Implementation Plan

> **For agentic workers:** execute tasks in order with failing tests first; use focused tests before a final full run.

**Goal:** Align the five shared Expert groups with CodeParadox, retain a labeled Academy-only Distributed Systems group, and present each use case as readable bullets.

**Architecture:** Correct `Problem.section` assignments at their content source, keep the Expert grouping helper data-driven, and replace the plain title list in the Roadmaps page with compact accessible cards using existing problem concepts.

**Tech Stack:** TypeScript, React, current Tailwind utility classes, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-cloud-roadmaps-expert.md`

## Global Constraints
- Preserve the user-selected sixth-group extension.
- Use existing content (`title`, `concepts`, and route IDs); do not copy website prose.
- Keep links keyboard-accessible and avoid decorative fonts for dense body copy.

## Review Focus
- The five shared groups match the current CodeParadox structure and named examples.
- Academy-only Distributed Systems content stays separate and visibly identified.
- Each card keeps its original problem ID and route.
- Empty concepts do not create blank bullet artifacts.
- Expert group rendering remains restricted to Software topic roadmap.

### Task 1: Add Expert grouping contract tests

**Files:**
- Test: `src/content/index.test.ts` or `tests/e2e/tracks-and-curriculum.e2e.ts`
- Read: `src/content/problems.ts`, `src/content/problems-software-extra.ts`, `src/content/index.ts`

- [x] Assert shared group titles and required example/problem membership.
- [x] Assert the Academy Distributed Systems extension has its own group.
- [x] Confirm coverage captures the formerly misplaced Dropbox and WhatsApp cases.

### Task 2: Align content and render hierarchy

**Files:**
- Modify: `src/content/problems.ts` and/or `src/content/problems-software-extra.ts`
- Modify: `src/pages/Roadmaps.tsx`

- [x] Move matching problem entries to the correct shared group; preserve all current cases.
- [x] Render each case in a card with a prominent title and concept bullets; render no empty bullets.
- [x] Mark the local sixth group as an Academy extension and maintain responsive layout.

### Task 3: Verify Expert routes and appearance

- [x] Each example links to its original Build ID (existing route data retained).
- [x] Focused route E2E and typecheck pass; visual narrow-width browser inspection remains unverified.
