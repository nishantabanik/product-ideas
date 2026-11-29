# Senior Engineer Decision Record — `platform-expansion`

**Date:** 2026-11-26
**Feature:** `platform-expansion`

## Discovered Baseline (`[DISCOVERED]`)
- `ProblemPage.tsx:30` previously computed `storeKey = `${id}:${mode}`` from raw route `:id`.
- `Learning.tsx:12` and `Roadmaps.tsx:10` previously cast `?track=` without validating against `TRACKS`.
- `DesignCanvas.tsx:46` formatted `HIT`/`TTL` footer only for `t === 'redis'`.

## Implementation Guidance (M1)
1. **Normalize `ProblemPage.tsx` `storeKey`:** Always compute `storeKey = `${p?.id ?? id}:${mode}`` so `/problems/FTS0001` and `/problems/SSA0001?mode=fix` share `designs`, `best[p.id]`, `notes[p.id]`, and `Favorites` seamlessly.
2. **Validate `?track=` query params:** Fall back to `'software'` if an invalid `?track=` value is passed to `Learning.tsx` or `Roadmaps.tsx`, and render a clean empty-state card when `agentic` or `cloud` have 0 guides in M1.
3. **Update `DesignCanvas.tsx:46`:** Format `HIT`/`TTL` footer for both `'redis'` and `'semantic-cache'` cleanly (`cfg.ttl ?? '1h'`).
4. **Preserve `submit(id, score)` 2-arg call:** Accept optional 3rd parameter `checks?: CheckResult[]` in `store.ts` and pass `live.current.r.checks` from `ProblemPage.tsx`.
