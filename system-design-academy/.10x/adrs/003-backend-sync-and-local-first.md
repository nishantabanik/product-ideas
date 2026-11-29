# ADR-003: Optional Backend API, Cloud Sync, and Local-First Preservation

**Status:** Accepted
**Date:** 2026-11-26
**Feature:** platform-expansion
**Author:** 10x-Team (Architect + DBA + Security)

## Context
Requirement R5 calls for wiring a real backend API and database to the existing server/Cloudflare/Vercel setup (`server/proxy.ts`, `server/worker.ts`, `server/vite-plugin.ts`, `functions/api/[[path]].ts`, `api/[...path].ts`, `wrangler.jsonc`, `vercel.json`) to support optional accounts, cloud sync, community solutions, weekly leagues, classroom cohorts, and public profiles/certificates — while strictly preserving anonymous local-first `localStorage` (`sda-v1`) as the zero-friction default.

## Decision
1. Keep Zustand `persist` key `'sda-v1'` as the primary unauthenticated source of truth; anonymous learners never hit required auth gates or uncaught network errors.
2. Extend `src/store.ts` in M1 with additive, backward-compatible fields (`adrs`, `customRoadmaps`, `locale`, `auth`, `srsAutoCards`, `lastFailedChecks`, `designUpdatedAt`) and deterministic `exportSnapshot(): SyncSnapshot` + `mergeCloudSnapshot(snap: SyncSnapshot)` actions.
3. Enforce monotonic merge invariants in `mergeCloudSnapshot`:
   - `best`, `xp`, `streak`, and `activity[date]` take `Math.max`.
   - `chaptersRead` and `quiz` take boolean union; `badges` keeps earliest unlock date; `lists` take set union.
   - `designs` resolve per key using `designUpdatedAt` timestamps; `adrs` merge by `id` keeping newer `updatedAt`; `customRoadmaps` and `srsAutoCards` deduplicate by `id`; `notes.__srs` merges per-card keeping `max(box)` and `max(due)`.
4. Reserve `ProfileExtensions.tsx`, `Community.tsx`, `Classroom.tsx`, and `PublicProfile.tsx` in M1 so M5 can plug in `server/db.ts` (Cloudflare D1 + deterministic in-memory store), `server/api-routes.ts`, and `src/services/apiClient.ts` without modifying M1 core layout.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Require sign-in on launch and move state strictly server-side | Simpler sync model | Breaks local-first anonymous requirement and existing `sda-v1` persistence | Violates R5 and offline/zero-signup UX |
| Last-write-wins overwrite on whole snapshot | Trivial server payload | Loses offline progress, solved problems, or badges when switching devices | Unacceptable data loss |

## Consequences

### Positive
- Zero breaking migrations for existing `localStorage['sda-v1']` users.
- Safe bidirectional offline-to-cloud reconciliation when a learner optionally signs in during M5.

### Negative
- Deleting a single ADR or custom roadmap offline while syncing concurrently with another device prefers existence unless tombstones are added later (acceptable for M1–M5 scope).

### Risks
- **Partial `useApp.setState(...)` in unit tests:** Existing tests (e.g., `providers.test.ts`) call `useApp.setState({ ai: ... })`. Actions in `store.ts` must defensively null-coalesce new fields (`s.adrs ?? []`, `s.designUpdatedAt ?? {}`).

## Dependencies
- `src/content/types.ts` (`SyncSnapshot`, `AuthUser`, `AdrRecord`, `AutoSrsCard`).
- M5 backend routes (`/api/auth/*`, `/api/sync`, `/api/solutions/*`, `/api/leaderboard`, `/api/profiles/:handle`, `/api/classrooms/*`, `/api/github/poc`).
