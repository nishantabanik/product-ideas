# CTO Decisions Index

## Role Charter
Own strategic direction, build-vs-buy choices, product differentiation, and sustainable technical moat for `system-design-academy`.

## Cross-Cutting Principles
- `[DISCOVERED]` **Executable simulator moat:** Unlike static diagram/reading sites, every problem runs through `src/sim/engine.ts` (throughput, utilisation, p95, cost, chaos, scoring).
- `[DISCOVERED]` **Zero-friction local-first default:** Browser `localStorage` (`sda-v1`) + BYOK AI providers require zero backend cost or mandatory sign-in for core learning.
- **Modular expansion:** Split curriculum and tooling across M1–M5 so every track and lab retains genuine deterministic simulation rather than static prose.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
