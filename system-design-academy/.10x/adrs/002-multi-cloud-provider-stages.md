# ADR-002: Dedicated Multi-Cloud Provider Stages (AWS, Azure, Google Cloud)

**Status:** Accepted
**Date:** 2026-11-26
**Feature:** platform-expansion
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
Requirement R2 mandates Cloud Design, Cloud Migration, Landing Zone, and Cloud System Design & Architecture curriculum and interactive stages separately for AWS, Azure, and Google Cloud as distinct contents and stages covering architecture, migration, landing zone, networking, identity/security, and operations without omitting sections. The existing `brand.generated.ts` already provides provider-specific icons and base mappings (`aws`, `azure`, `gcp`) inheriting generic simulator behavior via `COMPONENT_MAP[type].base`.

## Decision
1. Define strongly typed multi-cloud contracts in `src/content/types.ts`:
   - `CloudProviderId = 'aws' | 'azure' | 'gcp'`
   - `CloudStageKind` (`'architecture' | 'migration' | 'landing-zone' | 'networking' | 'identity-security' | 'operations'`)
   - Dedicated `CloudDesignModule`, `CloudMigrationModule`, `CloudLandingZoneModule`, `CloudStageSpec` (including optional `defaultNodes`/`defaultEdges` for interactive canvas loading), and `CloudProviderSpec`.
2. Reserve `src/content/cloud-providers.ts` and `src/pages/CloudProviders.tsx` (wired at `/cloud` via lazy route in M1) for M3 population, re-exporting `CLOUD_PROVIDERS` and `cloudProviderById` from `src/content/index.ts`.
3. Add the missing cloud/landing-zone generic simulator blocks (`control-tower`, `org-scp`, `terraform-state`, `gitops-controller`, `slo-monitor`, `dr-failover`) to `components.ts`, `configs.ts`, and `icons.tsx` in M1 using the existing 6 `Category` values (`compute`, `database`, `reliability`, `networking`).

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Single generic "Cloud" section with vendor tags | Less content authoring | Violates R2 requirement for distinct AWS, Azure, and GCP curriculum and stages | Fails explicit acceptance criteria |
| Introducing new `Category` literals (`'governance'`, `'iac'`) | Visual grouping in palette | Requires invasive changes to `CATEGORY_COLOR`, `DesignCanvas.tsx` prefixes/footers, and `GENERIC` config fallbacks | Higher regression surface in M1 |

## Consequences

### Positive
- Strict type guarantees that AWS, Azure, and GCP each define independent `design`, `migration`, `landingZone`, and all 6 stages.
- Provider stages can launch directly into interactive `DesignCanvas` topologies using existing `BRAND_SPECS` + new generic cloud components.

### Negative
- `CLOUD_PROVIDERS` is an empty stub array during M1 until M3 populates the full provider specifications and `/cloud` interactive view.

### Risks
- **Provider stage drift or omitted sections in M3:** Mitigated by requiring all 6 `CloudStageKind` entries and non-empty `design`, `migration`, and `landingZone` modules in M3 tests.

## Dependencies
- Depends on `src/content/types.ts`, `src/content/components.ts`, and `src/content/configs.ts` from M1.
- Consumed by M3 (`cloud-providers.ts`, `CloudProviders.tsx`) and M4 (`CloudLab.tsx`, Terraform exporter).
