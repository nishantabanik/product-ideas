# DBA Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- Zustand `persist` (`name: 'sda-v1'`) hydrates via shallow merge `{ ...initial, ...persisted }`.
- No server-side database exists yet in `server/` (`server/proxy.ts` only handles AI OAuth/CORS relays).

## Data Model & Merge Invariants (M1 & M5)
1. **M1 Additive Store Fields:** `adrs: AdrRecord[]`, `customRoadmaps: RoleRoadmap[]`, `locale: string`, `auth: { token: string | null; user: AuthUser | null }`, `srsAutoCards: AutoSrsCard[]`, `lastFailedChecks`, and `designUpdatedAt: Record<string, number>`.
2. **Monotonic Merge (`mergeCloudSnapshot`):**
   - Scores/XP/Streaks/Activity: `Math.max` per key/date.
   - `chaptersRead`, `quiz`: union (`||`); `badges`: union keeping earliest date; `lists`: deduplicated union.
   - `designs`: per-key timestamp comparison (`designUpdatedAt[key]`).
   - `adrs`: keyed by `id`, keep higher `updatedAt`.
   - `srsAutoCards`: deduplicated by `fail:${problemId}:${reqId}`.
   - `notes.__srs`: JSON-parsed per-card merge taking `max(box)` and `max(due)`.
3. **M5 Planned D1 Schema:** `users`, `sessions`, `snapshots`, `solutions`, `solution_votes`, `solution_comments`, `leaderboard_entries`, `certificates`, `classrooms`, `classroom_members`, `assignments` with indexed foreign keys on `user_id`, `problem_id`, and `handle`.
