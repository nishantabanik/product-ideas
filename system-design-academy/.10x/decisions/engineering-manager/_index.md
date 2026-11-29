# Engineering Manager Decisions Index

## Role Charter
Sequence milestones, enforce disjoint file ownership across parallel workers, manage risks, and track delivery readiness.

## Cross-Cutting Principles
- `[DISCOVERED]` **Clean milestone boundaries:** Separate M1 foundation from M2–M5 feature/content implementation so teams never collide on shared files.
- **Verify every milestone independently:** Each milestone runs `npm run build`, `rtk bypass npm run lint`, and `npm test` before sign-off.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
