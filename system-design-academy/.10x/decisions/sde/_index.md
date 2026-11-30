# SDE Decisions Index

## Role Charter
Implement clean, tested, minimal-change production code following established TypeScript and React conventions.

## Cross-Cutting Principles
- `[DISCOVERED]` **No runtime bloat in tests or bundles:** Keep `src/content/` static typed modules tree-shakeable and lazy-load secondary routes in `App.tsx`.
- **Verify every change immediately:** Run `npm run build`, `rtk bypass npm run lint`, and `npm test` after modifications.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
| `electron-auto-updates` | Implemented; CI pending | [electron-auto-updates.md](./electron-auto-updates.md) |
