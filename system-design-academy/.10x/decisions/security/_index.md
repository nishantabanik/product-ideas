# Security Engineer Decisions Index

## Role Charter
Protect credentials, user data, auth boundaries, AI/agent input surfaces, and GitHub PoC export flows.

## Cross-Cutting Principles
- `[DISCOVERED]` **Client-only BYOK keys:** AI provider API keys and OAuth tokens remain in the user's browser `localStorage` and are proxied only via allowlisted `/api/copilot/*`, `/api/chatgpt/*`, `/api/relay` endpoints.
- **No secret leakage in exports:** Generated `README.md`, `architecture.json`, Terraform, and ADR exports must never include AI provider keys, auth tokens, or local storage secrets.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
| `electron-auto-updates` | Reviewed; release CI pending | [electron-auto-updates.md](./electron-auto-updates.md) |
