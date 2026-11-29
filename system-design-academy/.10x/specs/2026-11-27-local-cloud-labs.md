# Local Cloud Labs: First Three Provider Pilots

## Approved scope

Add original, hands-on local cloud labs to SysDesignAcademy for AWS, Azure, and GCP using Floci. Keep current architecture diagram/simulator lessons unchanged. Provide documented GUI (Floci UI), Terraform, and Pulumi paths where verified or explicitly mark unsupported paths. Do not use real cloud accounts or credentials.

## First pilots

- AWS: S3 object lifecycle/versioning flow.
- Azure: Azure Blob Storage create/upload/read flow.
- GCP: Pub/Sub topic/subscription publish-and-receive flow.

Each lab describes start/setup, provision, verify, and destroy. Local cloud CLI/IaC commands are learner-run; the static browser app does not gain host command execution or container-socket access.

## Runtime and safety

- Run Floci and supporting containers with an already installed Docker-compatible runtime (Docker Desktop, Podman, or Rancher Desktop), subject to per-lab compatibility.
- No real provider credentials; only emulator endpoints and documented fake credentials.
- No privileged host socket exposed to web content. Host networking/trust-store changes are not required; for Azure, prefer toolbox-based TLS/endpoint routing.
- Do not install toolchains or provision cloud infrastructure automatically.
- Provisioning / destroy operations remain explicit user commands.
- Keep resource state isolated per learner/lab and cleanable.

## Verification and limitations

- Verify available Terraform flows using the installed Terraform when the local emulator runtime is available.
- Include Pulumi program/config only where the provider supports documented custom endpoints; flag unexecuted Pulumi paths.
- Verify the static app route, content contracts, tests, typecheck, and build.
- Kubernetes/kind is a follow-up after cloud pilots, not part of this first implementation.
