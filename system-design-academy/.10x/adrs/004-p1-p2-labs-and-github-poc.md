# ADR-004: P1/P2 Interactive Labs, Auto-SRS Hook, and GitHub PoC Export

**Status:** Accepted
**Date:** 2026-11-26
**Feature:** platform-expansion
**Author:** 10x-Team (Architect + Staff Engineer + Security)

## Context
Requirement R4 introduces P1 interactive labs (Structured AI Mock Interviewer, ML/LLM Eval Lab, Agent Trace Lab, Cloud Scenario Labs, Case Studies, Auto-Flashcards from failed checks), P2 tooling (Animated Explainers, TF/K8s Import, C4/ADR/Mermaid/TF Export, ADR Writer, AI Roadmap Generator, Authoring Studio, Offline Packs, Accessibility & i18n), and GitHub PoC bundle creation (`README.md` + full architecture artifacts) from passing lab/sandbox designs. M1 must prepare clean component/simulator/store/route foundations so M4 and M5 can plug these features in cleanly.

## Decision
1. Add the 14 net-new domain components (`agent-planner`, `tool-router`, `mcp-gateway`, `agent-memory`, `hitl-gate`, `guardrail-filter`, `semantic-cache` with `hitRatio: 0.65`, `trace-collector`, `control-tower`, `org-scp`, `terraform-state`, `gitops-controller`, `slo-monitor`, `dr-failover`) to `src/content/components.ts` and `icons.tsx`, while reusing existing `eval-harness` (`components.ts:42`) without duplication and populating all 15 `CONFIG` specs in `src/content/configs.ts`.
2. Keep `src/sim/engine.ts` backward-compatible across all 153 baseline problems (leveraging `COMPONENT_MAP[t]?.hitRatio` for `semantic-cache` attenuation automatically).
3. Extend `store.ts` `submit(problemId, score, checks?)` to remain 2-arg compatible while firing registered `onFailedChecks` callbacks and upserting deduplicated `AutoSrsCard` items keyed by `fail:${problemId}:${reqId}`.
4. Mount typed null-rendering extension slots (`ProblemExtensions.tsx`, `SandboxExtensions.tsx`, `ProfileExtensions.tsx`) and lazy route shells (`EvalLab.tsx`, `AgentLab.tsx`, `CloudLab.tsx`, `AdrWriter.tsx`, `Studio.tsx`, `CaseStudies.tsx`, `CloudProviders.tsx`, `Community.tsx`, `Classroom.tsx`, `PublicProfile.tsx`) in M1.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Duplicate `eval-harness` or introduce separate simulator engine for agentic/cloud | Isolated math | Breaks `brand.test.ts` unique `type` invariant (`eval-harness` already exists) and fragments canvas UX | Reusing existing `COMPONENT_MAP` and `simulate()` keeps one unified architecture |
| Hardcode P1/P2 UI directly inside `ProblemPage.tsx` and `Sandbox.tsx` in M4 | Slightly fewer wrapper files | Causes merge contention on `ProblemPage.tsx` / `Sandbox.tsx` | Slot components isolate M1 and M4/M5 edits cleanly |

## Consequences

### Positive
- Every P1/P2 lab and GitHub PoC flow has an explicit route, store hook, and extension slot ready from Day 1.
- Existing 153 simulation tests and `brand.test.ts` remain 100% green.

### Negative
- Placeholder route pages show a clean "Coming soon" card in M1 until M2–M5 replace their implementations.

### Risks
- **GitHub PoC credential handling in M4/M5:** Must never persist GitHub tokens inside exported `README.md` or `architecture.json` bundles; handled via M5 `/api/github/poc` or explicit ephemeral user token input.

## Dependencies
- `src/content/components.ts`, `src/content/configs.ts`, `src/store.ts`, `src/components/*Extensions.tsx`, `src/App.tsx`.
