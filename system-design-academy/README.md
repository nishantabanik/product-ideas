# System Design Academy

Learn system design from first principles, then prove it on a canvas backed by a capacity, latency and cost simulator.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npx vitest run --config tests/e2e/vitest.e2e.config.ts  # end-to-end contract tests
npm run lint     # oxlint checks
npm run build    # static build in dist/
npm run lab:browser     # build + local cloud labs in browser (http://127.0.0.1:47822/local-cloud-labs)
npm run electron:start  # build + Electron desktop app with built-in lab helper
```

## Desktop app releases and updates

The Electron release workflow runs for `v*` tags in the private source repository. For each release, bump `package.json` and the lockfile to the same version as the tag (for example, `0.0.2` and `v0.0.2`), merge the change to `main`, then push the tag. GitHub Actions builds the Windows, macOS, and Linux installers and publishes their updater metadata to the public downloads repository.

Packaged Windows and Linux apps check for updates at launch, offer to download an available update, then offer **Restart & Install** when ready. The Windows `latest.yml` and `.exe.blockmap` and Linux `latest-linux.yml` support these updates; users only download the installer. Unsigned macOS apps show an update notice and open the release page for manual DMG installation. Users on `v0.0.0` or `v0.0.1` must install `v0.0.2` manually.

## Deploy

| Target | Command | Config |
|---|---|---|
| Vercel | `npm run deploy:vercel` | `vercel.json` (SPA rewrite) |
| Cloudflare Workers (static assets) | `npm run deploy:cf-workers` | `wrangler.jsonc` |
| Cloudflare Pages | `npm run deploy:cf-pages` | `public/_redirects` |

The frontend is a static SPA, but API-backed features also require serverless API functions. The current API store is process-local memory, so accounts, classroom data, and cloud sync are not durable across serverless cold starts; configure a persistent database before relying on them in production. No deployment is performed by the checks below.

## Cloud lab safety and readiness

Start Docker Desktop or Podman first. Then use either workspace:

- **Browser:** From this checkout, run `npm ci` and `npm run lab:browser`. Open `http://127.0.0.1:47822/local-cloud-labs` in your browser. The command starts the local site and the lab helper without Electron. You can also use the hosted catalog while that helper runs; if prompted, allow local network access for the Academy site. If the hosted site can’t connect, use the local browser URL.
- **Desktop:** From this checkout, run `npm ci` and `npm run electron:start`. The desktop app starts the same helper and serves the catalog on the same local URL, which you can also open in a browser. Stop a lab before switching which program runs the helper; run only one helper at a time.

If Podman is installed, the helper uses it without running Docker checks. It uses `podman-compose` directly (or runs it through `uv`). Set `SDA_LAB_RUNTIME=podman` when starting either mode to stay on Podman even if its CLI is unavailable. On a computer with both engines, users who want Docker can explicitly set `SDA_LAB_RUNTIME=docker`.

Cloud labs use isolated provider emulators, not real AWS, Azure, or Google Cloud resources. Never enter real provider credentials. Start one provider stack at a time, delete lab resources before stopping the stack, then run the displayed stop command. All 90 exercises (30 each for AWS, Azure, and Google Cloud) are grouped by level (`Basic Labs`, `Advanced Labs`, `Architecture Labs`), surface active lab sessions and runtime install links (Docker Desktop / Podman Desktop), and open in a dedicated per-lab workspace (`/labs/local-cloud/run/:labId`) with their Terraform starter. For the 87 expanded exercises, the workspace check confirms Terraform resources are present; learners must also complete the exercise-specific checks shown in the guide. Only the original three exercises have end-to-end workflow verification. Draft means available to inspect and test, not verified or production-ready. See [Cloud lab status](.10x/status.md) for the current verification boundary.

## Features

- **Concepts & animated visual walkthroughs**: 58 concept lessons across 6 tracks (Software, ML/AI, LLM/GenAI, Agentic AI, Cloud & Platform, Security) and 3 levels (Foundations, Intermediate, Advanced) with plain explanations, worked situations, practice prompts, and knowledge checks. Three Software Foundations lessons (`sw-program`, `sw-api-contracts`, `sw-distributed`) include step-by-step animated visual walkthroughs with live metrics and failure/trade-off comparisons.
- **Tracks & guides**: 6 tracks (Software, ML/AI, LLM/GenAI, Agentic AI, Cloud & Platform, Security) with guides and labs
- Every guide opens with a concept diagram and each chapter that introduces a new concept gets its own, drawn from the same palette components and official icons as the Sandbox (AWS/Azure/GCP services, Kubernetes, Kafka, Prometheus, Grafana, Postgres…). Diagrams scale to fit the column, animate flow direction and avoid repeating an unchanged figure.
- **Local Cloud Labs & Electron desktop shell**: 90 local-emulator exercises (AWS, Azure, Google Cloud) grouped by level, opening in dedicated per-lab workspaces with interactive terminal, Terraform starter files, Podman-first / Docker runtime detection, and an Electron desktop app (`Windows`, `macOS`, `Linux`) with built-in lab helper and release auto-update support.
- 153 problems, all simulated, with Build, Fix and Interview (45-min timer) modes, reference solutions and walkthroughs
- Drag-and-drop canvas with 361 components: 92 generic blocks plus 269 branded AWS/Azure/GCP services and platform, observability, CI/CD, data and security tools. The palette leads with **Generic icons** (client, compute, networking, database, messaging, reliability), then **Cloud** and **Platform & DevOps**. Official packaged/product artwork retains its original colours; see [icon sources and coverage](BRAND_ICONS.md). Each node has an info popover and a Details panel with per-type settings (LB layer/algorithm/health checks/sticky sessions/read-after-write/region, cache TTL/jitter/single-flight, queue DLQ/retries, vector-DB ACL filter…). Some requirements are scored on these settings.
- Right-click a component to rename, open Details, duplicate or delete it. Double-click opens Details.
- Directed connections: drag from any side of A to B and arrows/packets flow A → B. Right-click a connection to reverse or delete it. Floating edges stay attached as nodes move.
- Canvas: undo/redo (⌘Z / ⇧⌘Z), one-click auto-layout ("Tidy"), and import from JSON or a pasted Mermaid flowchart (labels like "Redis", "Kafka", "S3", "API ×4" map to components and replicas)
- Results tab: "Compare with solution" shows which component types you are missing, have too few or too many of, or added beyond the reference
- Interactive guide widgets with live sliders: cache hit ratio vs latency, Little's Law, fleet sizing (N+k), availability math, LLM token budget
- Installable offline app (PWA) in production builds
- Export as PNG, JPEG, PDF, animated GIF (the flow keeps moving), Markdown with a Mermaid diagram, and JSON
- Sandbox with an AI Architect chat: describe a product and it draws the architecture from the lab components, then iterates on change requests
- Back-of-envelope estimator, per-problem notes, Favorites / lists, ⌘K search, daily challenge, free sandbox
- Gamification: XP and levels, streaks with freezes, daily goal, 10-tier leagues, badges, activity heatmap, spaced-repetition review
- Eight [tweakcn](https://tweakcn.com/) themes, each in light and dark mode: Starry Night, Bubblegum, Tangerine, Twitter, Northern Lights, Midnight Bloom, Mocha Mousse and Cosmic Night. Use the top-right sun/moon toggle and theme picker; preferences persist locally. Backgrounds, text, borders, canvas chrome and local fonts adapt. Text colours are contrast-adjusted; official product logos retain their original colours. Original Clean/Neon/Paper styles and six accents remain under "Original styles & accents".
- AI coach: OpenAI, Anthropic, Gemini, OpenRouter (API key or real PKCE sign-in), custom OpenAI-compatible endpoints

## Where things live

- `src/content/` — typed content (`types.ts`, `components.ts`, `problems.ts`, `guides-*.ts`, `concepts.ts`, `visual-concepts.ts`, `local-labs/`). Add problems/guides/concepts here; no code changes needed.
- `src/content/diagrams.ts` — Learn concept diagrams. Each entry is a list of palette component ids plus directed edges; `GUIDE_DIAGRAM` picks one per guide and `CHAPTER_RULES` overrides specific chapters (scoped per guide, so "token" means a session token in one guide and an LLM token in another). `src/content/diagrams.test.ts` checks every guide and chapter resolves, and that every node type and edge target is real.
- `src/components/ConceptDiagram.tsx` and `src/components/VisualConceptLesson.tsx` — read-only diagram renderer and step-by-step animated concept walkthrough player; `NodeGlyph.tsx` holds the shared node tile so the canvas, palette and Learn figures cannot drift apart.
- `src/pages/LocalCloudLabs.tsx`, `scripts/local-lab-runner.mjs`, `scripts/browser-local-labs.mjs`, and `electron/` — local cloud lab catalog, dedicated per-lab workspace, Podman/Docker lab helper, and Electron desktop shell with updater support.
- `src/sim/engine.ts` — deterministic traffic model. Numbers are teaching approximations, not vendor quotes.
- `src/store.ts` — all progress in `localStorage` (`sda-v1`), exportable from Settings.
- `src/themes/` — locally snapshotted tweakcn palettes and fonts. `npm run sync:themes` refreshes the eight public registry presets and regenerates readable text tokens (normal text ≥4.5:1 against the app's main surfaces). `src/themes/themes.test.ts` checks all 16 combinations. Theme source URLs are recorded in `presets.json`.

## Known limits (v1)

- Browser learning progress is stored locally in `localStorage` (`sda-v1`).
- API-backed accounts, classroom data, and sync use an in-memory store today; they are not production-durable until a persistent database is configured.
- Subscription sign-in (unofficial, opt-in, warnings shown in Settings):
  - **GitHub Copilot**: GitHub device-code login. Calls go through the app's `/api` proxy (`server/proxy.ts`, served by the Vite dev server, `server/worker.ts` on Cloudflare Workers, `functions/api/[[path]].ts` on Cloudflare Pages, and `api/[...path].ts` on Vercel).
  - **ChatGPT (Plus/Pro)**: Codex CLI sign-in. **Local only**, because OpenAI redirects this login to `localhost:1455` (the dev server listens there). Stop Codex CLI first if it holds that port.
  - **Claude**: API key only. Anthropic's terms forbid using Claude.ai subscription logins in third-party apps.
  - API-key settings for every provider are unchanged.
- Problems include machine-checked requirements, reference solutions, and (where playable) broken designs for Fix mode. Simulator numbers are teaching approximations, not vendor quotes.
- Guide content is original writing; codeparadox.io guides are behind a login and were not copied.
