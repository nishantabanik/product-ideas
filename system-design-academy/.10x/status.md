# Cloud lab status

**Current snapshot (2026-11-29):** 90 catalog exercises exist across AWS, Azure, and Google Cloud. Catalog presence and downloadable files do not mean a workflow is verified. One lab (AWS S3) has GUI and Terraform end-to-end verification. GCP Pub/Sub has Terraform and REST verification, but its GUI message-delivery path is not verified. Azure Blob remains Draft. Other catalog exercises remain Draft until each required path passes its release gate. No real cloud resources are provisioned by these local-emulator labs.

## Implementation baseline (2026-11-26)

- Feature: local-cloud-labs
- Phase: pilot implementation integrated; verification at that stage covered the static app only.
- Scope: first AWS, Azure, and GCP emulator lab pilots; Kubernetes deferred.
- Safety: local emulators only; do not use real provider credentials; no automatic host execution or cloud provisioning.
- Delivered: catalog/page/routes and pilot materials for AWS S3, Azure Blob, and GCP Pub/Sub.
- At that stage, runtime recipes were not verified against a live emulator; provider path gaps below are historical and superseded by dated updates below.
- Next then: validate provider runtime recipes; Kubernetes was separately scoped.

## Provider catalog expansion

- Approved: stock provider console, 30 labs per provider, shared setup at the top, and console opened separately on user action.
- Design: [ADR-002](adrs/002-provider-catalog-and-console.md).
- Release gate: GUI and Terraform end-to-end verification per lab before publication.
- Implemented in the Academy: provider links, collapsed setup and numbered labs, and an explicit external-tab console link. The three Compose profiles reached their matching console routes via Podman 6.0.2 and podman-compose 1.6.0 on macOS arm64. Docker Compose itself was not exercised.
- AWS S3 passed GUI create/upload/download (matching bytes)/delete and Terraform plan/apply/read-back/destroy. GCP Pub/Sub passed Terraform plan/apply plus REST publish, pull, acknowledgment, and Terraform destroy; the manual GUI path remains a draft. Azure Blob remains a draft.
- Catalog expansion and publication are incomplete: 1 of 90 labs has both paths verified. No site deployment or real cloud resources.

## Draft release

- User approved adding all remaining labs to the app ahead of live verification. This overrides the verification gate for drafts; it does not change which workflows may be labeled verified.
- AWS, Azure, and Google Cloud authors are working independently. Target: 30 per provider, including each existing pilot. Shared catalog checks enforce 90 unique IDs and real downloadable files.
- The agents exhausted their usage limits after leaving partial provider work. Parent integrated the partial work, completed all 30 entries/provider, repaired Azure download links and added its missing Event Hubs and Service Bus Terraform files.
- Catalog test: 90 unique IDs, 30 per provider, every Terraform link points to a real public file. Focused Academy route suite: 61 passed. Browser preview showed first and 30th exercise under each provider.
- `vite build` passes. `npm run build` remains blocked by pre-existing unrelated type errors in `src/content/cloud-providers.ts`, `src/pages/AdrWriter.tsx`, `src/pages/CloudProviders.tsx`, API adapters and server files; no local-lab errors are listed.
- All exercises other than the original AWS S3 lab are visibly marked Draft. No production deployment was run, and no container services remain running.
## Interactive workspace expansion

- All 90 catalog exercises now open the shared interactive workspace and load the exercise Terraform assets into its provider-specific toolbox.
- For the 87 expanded exercises, the workspace verification confirms Terraform state is populated; learners must also perform the exercise-specific checks. This is not end-to-end service verification.
- The original three workflows retain their existing specialized verification. No live container run of all expanded exercises was performed.
- Azure Blob Storage is titled “Azure Blob Storage: Create, Upload, Read Back.”

# Electron auto-updates (2026-11-30)

- Phase: Implementation and local verification complete; cross-platform CI and PR review pending.
- Approved behavior: Windows/Linux in-app download and restart/install; unsigned macOS update notice with manual release download.
- ADR: [ADR-005](adrs/005-electron-desktop-updates.md).
- First updater-enabled release requires a manual install for users currently on v0.0.0.
- Verification: `npm run build` passed; `npm test` passed (326 tests); updater version tests passed (2); macOS arm64 DMG packaging passed. Cross-platform package behavior still requires GitHub Actions.
- Security: updater downloads use GitHub HTTPS release assets; macOS release API tag is validated as numeric semver and the opened URL is a fixed public release URL.

## Desktop lab connection fixes (2026-12-02)

- The website now distinguishes an unreachable helper from an installed/stopped container engine and links to the desktop app that supplies the helper. Browser local-network and managed-device permissions remain required.
- Desktop v0.0.4 registers a fixed lab-launch URL, prevents duplicate instances, reports startup errors, adds standard CLI install locations to PATH, and preserves the Docker configuration used during detection when launching the lab.
- The packaged ESM helper failed to resolve from ASAR in the desktop smoke check. Desktop app files now use a normal filesystem layout; CI starts the actual packaged helper with each platform's Electron runtime before publishing.
- Regression coverage includes setup messages, Windows/macOS PATH handling, protocol validation, and the runner HTTP start/stop flow with an emulated container engine. This does not establish live Windows Docker or all-90 service-workflow compatibility.
- Apple signing/notarization is supported in the installer workflow but requires owner-supplied certificate/account secrets. Without them the macOS app remains unsigned; organisational approval cannot be bypassed in code.
