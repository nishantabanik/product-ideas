# Product Manager Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `Roadmaps.tsx` only supported topic groupings across 3 tracks without role paths, prerequisites, hours, or availability badges.
- `Problems.tsx` had no company interview pack filters and no paired `buildId`/`fixId` discovery.

## Product Decisions (M1–M5)
1. **M1 Role & Company Layer:** Ship 15 `RoleRoadmap` paths across 5 families (`engineering`, `data-ml`, `ai-llm`, `cloud-platform`, `architecture`) and 8 `COMPANY_PACKS` (`meta`, `google`, `amazon`, `uber`, `stripe`, `netflix`, `microsoft`, `atlassian`) with `focusSkills` and `loopStages`.
2. **Paired Build/Fix Identity:** Every problem displays `Build: <buildId>` (`SSA*`/`ML*`/`LLM*`) and `Fix: <fixId>` (`FTS*`/`FTM*`/`FTL*`) together, and `/problems/:fixId` opens directly in Fix mode.
3. **M2–M5 Scope Commitments:** M2 delivers Software/ML/LLM/Agentic content + 6 Case Studies; M3 delivers Cloud track + separate AWS/Azure/GCP stages; M4 delivers P1/P2 labs + GitHub PoC bundle; M5 delivers optional accounts, sync, community, leaderboards, and classroom mode.
