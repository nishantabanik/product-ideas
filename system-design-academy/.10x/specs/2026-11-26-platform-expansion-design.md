# Platform Expansion Design Specification — `system-design-academy`

**Date:** 2026-11-26
**Feature Slug:** `platform-expansion`
**Status:** Approved for M1–M5 Execution

## 1. Overview & Goals

Expand `system-design-academy` from a 3-track local-only simulator (35 guides, 153 problems) into an end-to-end interactive system design learning platform spanning five tracks (**Software**, **ML/AI**, **LLM/GenAI**, **Agentic AI**, **Cloud & Platform Engineering**), dedicated **AWS / Azure / Google Cloud** modules (Cloud Design, Cloud Migration, Landing Zones, and 6 Architecture Stages), **Role-based roadmaps**, **Paired Build/Fix problem identities**, **8 Company Interview Packs**, **P1/P2 interactive labs and tooling** (including GitHub PoC export), and an optional **Backend API & DB** that preserves zero-friction anonymous `localStorage` operation by default.

## 2. Requirements Coverage (R1–R5)

- **R1 — Five-Track Curriculum & Content Expansion:**
  - `TrackId = 'software' | 'ml' | 'llm' | 'agentic' | 'cloud'`.
  - Target counts across M2–M3: Software (`>=41` guides, `>=151` problems including LLD/OOD & case studies), ML (`>=18` guides, `>=60` problems including MLOps labs), LLM (`>=16` guides, `>=18` problems), Agentic (`12–18` guides, `40–50` problems, `9–15` playable labs covering agent loops, tool use, memory, planning/reflection, multi-agent, MCP, HITL, safety/prompt injection, observability/eval), Cloud (`12–18` guides, `40–50` problems, `9–15` playable labs covering K8s, IaC/Terraform, GitOps/CI-CD, observability, SLO/SRE, incidents, DR, FinOps).
- **R2 — Dedicated Multi-Cloud Curriculum & Stages (AWS, Azure, GCP):**
  - Separate non-empty `CloudProviderSpec` entries for `aws`, `azure`, and `gcp`, each containing `design`, `migration`, `landingZone`, and 6 `CloudStageSpec` stages (`architecture`, `migration`, `landing-zone`, `networking`, `identity-security`, `operations`).
- **R3 — Role Roadmaps, Paired Build/Fix IDs, Company Interview Packs:**
  - `RoleRoadmap` (`id`, `name`, `family`, `whoFor`, `prerequisites`, `estimatedHours`, `availability`, `sections`) surfaced via a Topic | Role tab switch on `/roadmaps` and dedicated timeline views on `/roadmaps/role/:id`.
  - Every `Problem` carries `buildId` (`id === buildId`) and `fixId` (`FTS*`, `FTM*`, `FTL*`, `FTA*`, `FTC*`), with `problemById(idOrPairId)` resolving both and normalizing `ProblemPage` storage keys onto canonical `${p.id}:${mode}`.
  - 8 `COMPANY_PACKS` (`meta`, `google`, `amazon`, `uber`, `stripe`, `netflix`, `microsoft`, `atlassian`) with ordered `problemIds`, `focusSkills`, and `loopStages`.
- **R4 — Interactive Labs (P1), Tooling (P2), & GitHub PoC Save:**
  - P1: Structured AI Mock Interviewer (6 phases + rubric), ML/LLM Evaluation Lab, Agent Trace Lab (fault injection + cost per task), Cloud Scenario Labs, Real Architecture Case Studies (Uber, Netflix, Discord, Stripe, Twitter/X, WhatsApp), and Auto-Flashcards generated from failed requirement checks (`fail:${problemId}:${reqId}`).
  - P2: Animated Explainers, Terraform/K8s manifest import, C4/ADR/Mermaid/Terraform export, ADR/Design-Doc Writer, Team/Classroom Mode, AI Roadmap Generator, Content Authoring Studio, Offline/Mobile Packs, Accessibility & i18n.
  - GitHub PoC Export: Finalized passing lab/sandbox architectures export a standalone repository bundle (`README.md`, `architecture.json`, `infra/main.tf`, K8s manifests, ADR) with OAuth/PAT push support.
- **R5 — Optional Backend API, Accounts, Sync, Community, Leaderboards:**
  - Unified Fetch `/api/*` router (`server/proxy.ts` + `server/api-routes.ts` + `server/db.ts` D1/in-memory storage) supporting Vite dev, Cloudflare Workers/Pages, and Vercel Edge while keeping `localStorage['sda-v1']` anonymous mode as default.

## 3. Architecture & Milestone Boundaries

1. **M1 (Foundation):** Governance (`.10x/`), `src/content/types.ts`, 14 disjoint M2/M3 barrel stubs, `buildId`/`fixId` on all 153 baseline problems, 14 net-new generic components + 15 `CONFIG`s (`eval-harness` reused without duplication), `roles.ts` (15 roles), `companies.ts` (8 packs), `store.ts` sync/SRS/ADR/auth extensions, core UI + extension slots (`ProblemExtensions`, `SandboxExtensions`, `ProfileExtensions`) + 10 lazy route shells.
2. **M2 (Core Track Expansion + Agentic + Cases):** Populates `*-software-c.ts`, `*-ml-extra.ts`, `*-llm-extra.ts`, `*-agentic.ts`, `play/b5..b8.ts`, `diagrams-extra.ts`, `cases.ts`, `CaseStudies.tsx`.
3. **M3 (Cloud Track + AWS/Azure/GCP Stages):** Populates `*-cloud.ts`, `play/b9-cloud.ts`, `diagrams-cloud.ts`, `cloud-providers.ts`, `CloudProviders.tsx`.
4. **M4 (P1/P2 Labs & GitHub PoC):** Populates `src/sim/{eval,agentTrace,cloudScenarios}.ts`, `src/ai/{interviewer,roadmapGenerator}.ts`, `src/services/{srsAutoCards,githubPoc,offlinePacks}.ts`, `src/i18n/`, `src/components/{MockInterviewer,GithubPocModal,ExplainerPlayer,importers,exporters,a11y}` and the 5 M4 lazy pages.
5. **M5 (Backend, Auth, Community, Classroom):** Populates `server/{db,api-routes,schema.sql}`, `src/services/apiClient.ts`, `src/components/AuthModal.tsx`, `Community.tsx`, `Classroom.tsx`, `PublicProfile.tsx`, and `ProfileExtensions.tsx`.

## 4. Verification Strategy

- `npm run build` (`tsc -b && vite build`) verifies strict TypeScript (`verbatimModuleSyntax`, `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`) and bundle integrity.
- `rtk bypass npm run lint` (`oxlint`) verifies zero errors and zero new React compiler/refresh warnings.
- `npm test` (`vitest run`) executes all baseline suites (205 tests) plus M1–M5 unit/integration tests and opaque-box E2E verification.
