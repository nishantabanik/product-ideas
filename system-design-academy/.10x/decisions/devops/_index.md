# DevOps Engineer Decisions Index

## Role Charter
Maintain build tooling, multi-target deployment parity (Vite, Cloudflare Workers/Pages, Vercel Edge), and bundle hygiene.

## Cross-Cutting Principles
- `[DISCOVERED]` **Unified Fetch runtime:** `server/proxy.ts` is mounted by `server/vite-plugin.ts`, `server/worker.ts` (`wrangler.jsonc`), `functions/api/[[path]].ts`, and `api/[...path].ts` (`vercel.json`).
- **Route code-splitting:** Lazy-load secondary pages via `React.lazy` + `Suspense` to keep initial bundle fast.

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
| `electron-auto-updates` | PR/release validation pending | [electron-auto-updates.md](./electron-auto-updates.md) |
