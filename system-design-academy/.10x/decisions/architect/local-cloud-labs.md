# Architecture decision: local-cloud-labs

- Keep the React app static; a lab page presents docs, scripts, and IaC configurations but never runs shell commands.
- Provider exercises are isolated under `public/labs/local-cloud/{aws,azure,gcp}` and linked from typed catalog content.
- Floci is the API compatibility layer; Docker-compatible runtime is the container layer.
- Provisioning and destroy are user-initiated in the terminal or Floci UI; no account credentials enter the app.
- Kubernetes/kind remains a later, separately scoped runtime feature.
