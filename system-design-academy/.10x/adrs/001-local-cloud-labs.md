# ADR-001: Local Cloud Labs Use Floci and Learner-Run Tooling

**Status:** Accepted
**Date:** 2026-11-27
**Feature:** local-cloud-labs

## Context

SysDesignAcademy currently provides simulated cloud architecture scenarios, not live provider API exercises. The user wants safe AWS/Azure/GCP deployment practice with GUI, Terraform, and Pulumi paths. The web app is a static React/Vite app and cannot safely access a learner's container socket or run arbitrary host commands.

## Decision

Add static, original provider lab guides and downloadable/copyable local commands/configuration that target Floci through a learner-managed Docker-compatible runtime. Keep provisioning explicit and local. Link to Floci UI for supported GUI operations. Start with one complete representative lab per cloud; add Kubernetes/kind later.

## Alternatives considered

| Alternative | Pros | Why not now |
|---|---|---|
| Embed Docker/Podman socket or arbitrary command runner in the web app | Seamless browser interaction | Unsafe authority boundary; static web app has no trusted local runtime |
| Provision real AWS/Azure/GCP resources | Highest production fidelity | Billing, credentials, and cleanup risks; not needed for initial practice |
| Simulated UI only | No setup or resource cost | Does not exercise real cloud-compatible APIs or IaC providers |

## Consequences

- Learners must install/run a supported container engine and provider CLI/IaC tool themselves.
- Labs can prove only emulator-supported operations; guides must disclose differences from real cloud behavior.
- Azure Terraform needs TLS and Azure data-plane hostname routing; use a toolbox/containerized path rather than changing the host trust store.
- Pulumi coverage is provider- and operation-specific and must not be implied without verification.
- Webapp changes remain static and do not provision resources or handle credentials.
