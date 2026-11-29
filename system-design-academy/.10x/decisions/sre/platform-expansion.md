# SRE Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `src/sim/engine.ts` runs deterministic topology, throughput, p95, cost, and check evaluation locally in <5ms.
- `src/components/DesignCanvas.tsx` includes chaos mode (node kill + 3x traffic spike).

## Reliability & Observability Decisions (M1–M5)
1. **M1 Cloud/SRE Building Blocks:** Add `slo-monitor`, `dr-failover`, `control-tower`, `org-scp`, `terraform-state`, `gitops-controller`, and `trace-collector` so reliability and observability patterns are first-class simulated nodes.
2. **Safe Hydration & Storage Resilience:** `store.ts` preserves `sda-v1` fallback and handles missing/partial persisted keys defensively.
3. **M4/M5 Operational Roadmap:** M4 adds interactive Cloud Scenario Labs (bad rollout, node loss, SLO burn, Terraform drift, incident timeline) + Offline Packs; M5 adds `/api/health` readiness endpoint and non-blocking sync retries.
