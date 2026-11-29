# DevOps Engineer Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `wrangler.jsonc` configures `assets.not_found_handling: "single-page-application"` and `run_worker_first: ["/api/*"]`.
- `vercel.json` rewrites non-`/api/*` paths to `/index.html` for SPA client routing.
- `package.json` exposes `build`, `lint`, `test`, `deploy:cf-workers`, `deploy:cf-pages`, `deploy:vercel`.

## Deployment & Build Decisions (M1–M5)
1. **SPA Route Parity:** All new M1–M5 client routes (`/roadmaps/role/:id`, `/cases`, `/cloud`, `/eval-lab`, `/agent-lab`, `/cloud-lab`, `/adr`, `/studio`, `/community`, `/classroom`, `/u/:handle`) resolve cleanly under existing SPA fallback rules in Vite, Cloudflare, and Vercel.
2. **Lazy Chunk Splitting:** The 10 new route pages are mounted via `React.lazy()` in `src/App.tsx` so initial landing load remains lean.
3. **M5 Preparation:** Existing `server/proxy.ts` remains untouched in M1; M5 will extend `wrangler.jsonc` with D1 binding and wire `server/api-routes.ts` across all 4 entrypoints.
