# DBA Decisions Index

## Role Charter
Ensure client-side persistence schemas (`sda-v1`), cloud sync payloads (`SyncSnapshot`), and upcoming D1/SQL schemas (`server/schema.sql`) preserve data integrity and safe migrations.

## Cross-Cutting Principles
- `[DISCOVERED]` **Canonical `localStorage` key:** `sda-v1` stores `best`, `designs`, `chaptersRead`, `quiz`, `lists`, `notes` (including `notes.__srs` Leitner JSON), `xp`, `weekXp`, `week`, `streak`, `freezes`, `activity`, `badges`, `ai`.
- **Additive schema evolution:** Never break or drop existing `sda-v1` fields; default new fields safely on hydration.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
