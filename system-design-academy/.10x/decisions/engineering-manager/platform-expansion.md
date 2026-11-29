# Engineering Manager Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `docs/feature-gap-analysis.md` cites 149 problems, whereas live `src/content/problems.ts` contains **153** problems (105 Software, 40 ML, 8 LLM), all playable with valid `broken` specs.

## Delivery Sequencing (M1–M5)
1. **M1 (Foundation):** `.10x/` governance + ADRs `001`–`004`, `types.ts`, M2/M3 barrel stubs, `buildId`/`fixId` on all 153 problems, 14 net-new components + 15 `CONFIG`s, `roles.ts` (15 roles), `companies.ts` (8 packs), `store.ts` hooks, core UI + extension slots + 10 lazy routes, `m1-foundation.test.ts`.
2. **M2 (Curriculum + Agentic + Cases):** Disjoint write ownership over `*-software-c.ts`, `*-ml-extra.ts`, `*-llm-extra.ts`, `*-agentic.ts`, `play/b5..b8.ts`, `diagrams-extra.ts`, `cases.ts`, `CaseStudies.tsx`.
3. **M3 (Cloud + AWS/Azure/GCP):** Disjoint write ownership over `*-cloud.ts`, `play/b9-cloud.ts`, `diagrams-cloud.ts`, `cloud-providers.ts`, `CloudProviders.tsx`.
4. **M4 (P1/P2 Labs + GitHub PoC Bundle):** `src/sim/`, `src/ai/`, `src/services/`, `src/i18n/`, `ProblemExtensions.tsx`, `SandboxExtensions.tsx`, and M4 lazy pages.
5. **M5 (Backend API, DB, Auth, Community, Classroom):** `server/`, `api/`, `functions/`, `apiClient.ts`, `ProfileExtensions.tsx`, and M5 lazy pages.
