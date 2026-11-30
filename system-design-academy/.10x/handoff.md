# Handoff

> Historical implementation handoff (2026-11-27). For the current verification boundary, use [status.md](status.md). Catalog inclusion and link checks do not constitute runtime verification.

Routes are `/local-cloud-labs` and `/labs/local-cloud`; provider content is in `src/content/local-labs/` and supporting files are under `public/labs/local-cloud/`. Kubernetes remains separate.

The approved catalog design is in `adrs/002-provider-catalog-and-console.md`. `public/labs/local-cloud/compose.yaml` was exercised successfully with Podman and `uvx --from podman-compose==1.6.0 podman-compose` for all three provider profiles. The Academy link opens the console in a separate tab; this was exercised in OpenCode Chromium. AWS S3 passed both execution paths. GCP Pub/Sub passed Terraform plus REST message delivery and cleanup; the console exposed Create topic but message delivery via GUI was not verified. Azure Blob Terraform remains a sketch. Continue expanding verified lessons; do not publish the 90-lab catalog until every exercise passes both paths.

Update 2026-11-27: all three provider tracks now contain 30 labs and are wired into `src/content/local-labs/index.ts`. Shared catalog test confirms 90 unique entries and every linked Terraform file exists. AWS and GCP each provide one `.tf` per lab. Azure labs share pinned provider/toolbox configuration and provide one resource file per exercise. All new labs remain marked Draft; this was implementation ahead of tomorrow's user-led test pass, not a claim that every recipe works. `vite build`, catalog tests, and the 61-test route suite passed. `npm run build` hits unrelated existing TS errors in cloud providers, ADR writer, API and server code. No production deployment was performed; preview uses the existing Vite server on localhost:5180.
# Electron auto-updates

Implement the approved plan in `.10x/specs/2026-11-30-electron-auto-updates.md` and ADR-005. The code lives in the root Electron workflow and `system-design-academy/` package. Keep changes scoped to desktop updating. Existing v0.0.0 users need a manual first upgrade because their app has no updater.
