# SRE Decisions Index

## Role Charter
Ensure client-first resilience, graceful degradation when offline or unauthenticated, SLO instrumentation, and operational runbooks.

## Cross-Cutting Principles
- `[DISCOVERED]` **Zero single point of failure for learning:** All simulations (`engine.ts`) and curriculum data run deterministically in-browser with zero backend dependency.
- **Graceful fallback:** Future network/API features must degrade cleanly to `localStorage` (`sda-v1`) without uncaught exceptions.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
| `electron-auto-updates` | Monitoring/CI follow-up pending | [electron-auto-updates.md](./electron-auto-updates.md) |
