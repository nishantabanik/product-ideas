# Senior Engineer Decisions Index

## Role Charter
Guide implementation details, review state/UI edge cases, and prevent subtle regressions across canvas, routing, and persistence.

## Cross-Cutting Principles
- `[DISCOVERED]` **Canonical key discipline:** `store.ts` `best`, `notes`, and `designs` key by `p.id` and `${p.id}:${mode}`.
- **Defensive state reads:** Guard all optional store fields and URL search params (`?track=`, `?company=`, `?view=`) against unknown values.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
