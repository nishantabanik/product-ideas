# Security Engineer Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `server/proxy.ts` enforces strict origin/host allowlisting for `/api/copilot/*`, `/api/chatgpt/*`, `/api/relay`.
- `Settings.tsx` exports `sda-v1` progress JSON locally.

## Security Controls (M1–M5)
1. **Snapshot Exclusion (`exportSnapshot`):** `exportSnapshot(): SyncSnapshot` explicitly omits `ai.providers` (API keys / OAuth tokens) and `auth.token` so sync payloads never transmit user AI credentials or session secrets.
2. **Auth Boundary in Store:** `auth` defaults to `{ token: null, user: null }` and `logout()` clears both fields cleanly.
3. **Future M4/M5 Controls:** M4 `guardrail-filter` & Agent Trace Lab model prompt-injection and PII redaction defenses; M5 backend enforces PBKDF2/WebCrypto password hashing, HTTP-only/bearer token validation, per-user ownership checks on `DELETE`/`PUT`, and sanitized GitHub PoC exports.
