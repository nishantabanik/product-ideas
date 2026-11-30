# QA Engineer Decisions Index

## Role Charter
Enforce automated regression gates, schema/reference validation, and requirement-driven test coverage across M1–M5.

## Cross-Cutting Principles
- `[DISCOVERED]` **Existing test invariants:** `engine.test.ts` verifies every playable problem's `solution === 100` and `broken < 100`; `diagrams.test.ts` verifies 1:1 `GUIDE_DIAGRAM` coverage; `brand.test.ts` verifies unique `COMPONENTS` types.
- **Zero-regression policy:** All 205 baseline tests must stay green alongside new milestone suites.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
| `electron-auto-updates` | Local tests passed; platform CI pending | [electron-auto-updates.md](./electron-auto-updates.md) |
