# Product Ideas Monorepo

A multi-application monorepo housing full-stack web applications, local-first desktop/CLI tools, and interactive learning platforms. Each project lives in its own top-level directory with independent dependencies, runtime configuration, tests, and deployment targets.

---

## Applications at a Glance

| Application | Purpose | Primary Stack | Default Local Port | Deployment / Distribution |
| --- | --- | --- | --- | --- |
| [`Li-X-Analyzer`](./Li-X-Analyzer) | LinkedIn & X content studio, Postiz scheduler, unified comments inbox, analytics, and AI advisory | Next.js 16, React 19, TypeScript, PostgreSQL (Neon) | `3000` | Vercel (`fra1`) + Vercel/GitHub Cron |
| [`daily-app-scheduler`](./daily-app-scheduler) | Local-first Mac daily productivity & health tracker (Garmin, Pomodoro, Google/Outlook Calendar, PDF reports) | Python 3.12 (`uv`), Streamlit, SQLite, Altair, `fpdf2` | `8501` | Local macOS app (`./run.sh`, `launchd` autostart) |
| [`everyday-german`](./everyday-german) | Bilingual (EN/DE) telc A1/A2/B1 exam prep, 495+ activities, micro-lessons, games, and CV Studio | Node.js `>=22.13` (ESM), Vanilla JS/CSS, `pdfjs-dist` | `4173` | Local / static Node HTTP server |
| [`system-design-academy`](./system-design-academy) | Interactive system design learning, 361-node canvas, traffic/cost simulator, and local Cloud Labs | React 19, TypeScript, Vite 8, `@xyflow/react`, Zustand, Electron 45 | `5173` | Vercel, Cloudflare Workers/Pages, Desktop (`.dmg`, `.exe`, `.AppImage`) |

---

## Repository Structure

```text
product-ideas/
├── .github/
│   └── workflows/
│       └── desktop-installers.yml   # Cross-platform Electron builds & release publishing for System Design Academy
├── Li-X-Analyzer/                   # Next.js 16 + Postgres social analytics & publishing platform
├── daily-app-scheduler/             # Python + Streamlit personal scheduler, Pomodoro, & Garmin sync
├── everyday-german/                 # Zero-framework Node.js telc German exam prep & CV Studio
├── system-design-academy/           # React + Vite + Electron system design simulator & cloud labs
└── README.md                        # Repository overview and end-to-end application guide
```

---

## Quick Prerequisites

Depending on which application you want to run, ensure the following tools are installed:

- **Node.js `>=22.13.0`** & **npm** — required for `Li-X-Analyzer`, `everyday-german`, and `system-design-academy`.
- **macOS + `uv` (auto-installed by `./run.sh`)** — `daily-app-scheduler` bootstraps its own private Python 3.12 environment in `.venv/`.
- **PostgreSQL (e.g., Neon)** & **Postiz API key** — required for `Li-X-Analyzer`.
- **Podman or Docker** *(optional)* — required only for running interactive local Cloud Labs in `system-design-academy`.

---

## Applications — End-to-End Details

### 1. Li-X-Analyzer

> **Directory:** [`Li-X-Analyzer/`](./Li-X-Analyzer) · **Detailed Docs:** [`Li-X-Analyzer/README.md`](./Li-X-Analyzer/README.md) · [`EXPORT_INSTRUCTIONS.md`](./Li-X-Analyzer/EXPORT_INSTRUCTIONS.md)

An all-in-one workspace to plan, write, schedule, engage, and measure content across **LinkedIn** and **X (Twitter)** for a solo creator or small team.

#### Core Capabilities
- **Measure & Analytics:** Unified Overview, side-by-side platform analytics, post speed/first-hour growth curves, period-over-period comparisons, Benchmarks, Content analysis (topics, formats, lengths, hooks), Goals, Follower growth attribution, and weekly/monthly PDF reports (with optional Resend email delivery).
- **Profile Sync & Import:** Official X and LinkedIn profile sync (posts, metrics, followers, mentions, and public conversations) plus idempotent CSV/export imports.
- **Studio & AI Writing:** Kanban board (`ideas → drafts → review → approved → scheduled`), draft rules checker & scorer, 61 story formats, **My Style** voice/memory profiles, 3-version generator, cross-platform adaptation (LinkedIn, short X post, X thread with character counters), Content Pillars, and Hook/Template library.
- **Scheduling & Queue:** Postiz-backed Calendar, optional/mandatory approval workflow, best-time-to-post heatmaps, weekly queue slots with **Fill the queue**, evergreen winner recycling, and bulk CSV/Excel scheduling.
- **Engagement & Advisory:** Unified Comments & DM inbox, reply templates, quiet-conversation follow-up reminders, Lead & Target streak trackers, post performance alerts (email/Telegram), daily automated Advisory & Playbook, 6 browser-saved themes (Studio, Editorial, Coastal, Midnight, Terminal, Orchid), and a page-aware **Side Advisor** chat.

#### Architecture & Layout
- `app/` — Next.js 16 App Router pages and API routes (including Vercel cron endpoints).
- `lib/` — Domain modules (`lib/advisory`, `lib/comments`, `lib/llm`, `lib/studio`, `lib/features-catalog.ts`).
- `dev-tools/` — Fake services and browser tests for running without live external accounts.
- Database — PostgreSQL (`postgres` driver), auto-initializing tables on first use; encrypted saved connections via `SESSION_SECRET`.

#### Run, Test & Deploy
```bash
cd Li-X-Analyzer
cp .env.example .env.local   # Configure DATABASE_URL, POSTIZ_API_KEY, APP_PASSWORD, SESSION_SECRET, CRON_SECRET
npm install
npm run dev                  # http://localhost:3000
npm run typecheck            # TypeScript check
npm test                     # Node native test runner (lib/**/*.test.ts)
npm run build                # Production Next.js build
```

- **Environment Variables:**
  - **Required:** `DATABASE_URL`, `POSTIZ_API_KEY`, `POSTIZ_API_URL`, `APP_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET`.
  - **Optional:** `RESEND_API_KEY`, `NOTIFY_EMAIL_TO`, `NOTIFY_EMAIL_FROM`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, X API keys (`X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET` or `X_BEARER_TOKEN`, `X_USERNAME`, `X_FULL_ARCHIVE_SEARCH`), LinkedIn OAuth (`LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `APP_URL`, `LINKEDIN_READ_SCOPES`), and LLM gateway (`GATEWAY_API_URL`, `GATEWAY_API_KEY`, `GATEWAY_MODEL`).
- **Deployment:** Deploy `main` to Vercel (`vercel.json` pins functions to `fra1` to sit close to `eu-central-1` Neon). Daily cron jobs run at `06:00 UTC` (Postiz sync) and `06:20 UTC` (Advisory); optional 15-minute post pulse checks run via GitHub Actions.

---

### 2. daily-app-scheduler

> **Directory:** [`daily-app-scheduler/`](./daily-app-scheduler) · **Detailed Docs:** [`daily-app-scheduler/README.md`](./daily-app-scheduler/README.md)

A privacy-first, local macOS daily productivity, focus, calendar, and health dashboard backed by a local SQLite database (`data/daily.db`).

#### Core Capabilities
- **Garmin Connect Integration:** Syncs sleep (bedtime, wake-up, sleep score, deep/REM/light stages), workouts, steps, resting heart rate, stress, and Body Battery, with multi-year historical backfill support.
- **Pomodoro & Focus Engine:** Configurable cycles (default `3 × 25 min` focus, `5 min` short break, `15 min` long break), topic/project tagging, persistent timer state across tab closes, rotating motivational quotes, and smart **Movement nudges** during breaks.
- **Focus Audio:** Built-in 16 Hz focus tracks, ambient soundscapes (rain, ocean, forest birds, brown/white noise, calm study music, meditation drone), plus custom local MP3/WAV/M4A/AAC/OGG upload.
- **Calendar & Open Rooms:** Two-way Google Calendar & Google Meet creation (with optional synced Pomodoro co-working invites) and read-only Outlook Calendar via Microsoft Graph device login or published ICS feeds. Long-standing "Open rooms" (6+ hours) are excluded from timeline totals and logged only for joined duration.
- **Insights, Notifications & Reports:** Weekly goal progress bars, 12-month deep-work heatmap, sleep/workout vs. focus correlations, native macOS notifications via a background worker, weekly PDF generation (`fpdf2`) with optional Monday `08:00` Gmail delivery, and CSV export.

#### Architecture & Layout
- `app.py` — Main Streamlit UI (`Today`, `Meetings`, `Activities`, `Insights`, `History`, `Setup` views).
- `pomodoro.py`, `rooms.py`, `quotes.py`, `movement.py`, `sounds.py` — Focus timer, open rooms, quotes, movement nudges, and audio playback.
- `google_api.py`, `google_login.py`, `outlook_api.py`, `calendar_sync.py` — Google Calendar/Meet, Microsoft Graph, and ICS calendar integrations.
- `garmin_sync.py`, `garmin_login.py`, `activity_types.py`, `sync.py` — Garmin Connect sync and activity grouping.
- `insights.py`, `report.py`, `worker.py`, `notifier.py`, `db.py`, `config.py` — Analytics, PDF reports, background daemon, macOS notifications, SQLite persistence, and `.env` configuration.

#### Run & Commands
```bash
cd daily-app-scheduler
./run.sh                     # Bootstraps uv + Python 3.12 in .venv/, creates .env, starts http://localhost:8501
./run.sh google              # One-time Google Calendar OAuth setup (requires google_credentials.json)
./run.sh outlook             # One-time Microsoft Graph device login for Outlook
./run.sh login               # One-time Garmin Connect login (saves tokens to data/garmin_tokens/)
./run.sh history 365         # Backfill 365 days of Garmin history
./run.sh sync 30             # Backfill last 30 days across sources
./run.sh update              # Update dependencies (e.g., garminconnect)
./run.sh autostart on|off    # Enable or disable macOS login background launch
```

---

### 3. everyday-german

> **Directory:** [`everyday-german/`](./everyday-german) · **Detailed Docs:** [`everyday-german/README.md`](./everyday-german/README.md)

A responsive, bilingual (English/German UI with German-only exam content) web application for adults preparing for **telc Deutsch A1, A2, and B1** certifications.

#### Core Capabilities
- **Exam & Practice Catalogue:** 495+ original activities across **Lesen** (150), **Hören** (150), **Schreiben** (105), and **Sprechen** (90), plus 30 shared everyday scenarios.
- **Full Timed Mock Exams:** Five complete telc A1 practice papers (`Prüfung 01–05`, `#mock?exam=telc-a1-p1` … `p5`) aligned to official Start Deutsch 1 structure (20-min Listening + 45-min shared Reading/Writing + 15-min Oral simulation, 60-point marking with 36-point pass threshold), alongside A2 and B1 exam modules.
- **Structured Learning & Games:** 75 guided micro-lessons (`understand / use / recall`), 24+ vocabulary flashcards, 5 playable language games, 4 personal journey checklists, and a readiness check.
- **CV Studio & ATS Heuristic:** 10 editable CV sections, 3 layouts, live preview, local draft persistence, JSON export, browser Print/Save as PDF, document import (PDF up to 20 pages via `pdfjs-dist`; DOC/DOCX on macOS via `textutil`), and a transparent local keyword-coverage heuristic against pasted job descriptions.
- **Audio & Themes:** Browser German speech synthesis with adjustable speed, optional cached MP3 playback generated via ElevenLabs (`eleven_v3`), and 5 light palettes (sage, ocean, lavender, sand, rose) plus dark mode.

#### Architecture & Layout
- `server.mjs` — Dependency-free loopback HTTP server serving static assets and local PDF/document extraction endpoints.
- `src/` — `app.js` (views & interactions), `content.js` (practice catalogue), `telc-exams.js` (5 A1 papers), `telc-a2-exams.js`, `telc-b1-exams.js`, `telc-format.js` (timed flows & scoring), `i18n.js` (EN/DE strings), `state.js` (validated `localStorage` persistence), `styles.css`.
- `scripts/generate-audio.mjs` — Optional CLI script to cache ElevenLabs MP3s into `public/audio`.
- `test/` — Node native test suite (`test/telc-papers.test.mjs`, `test/state.test.mjs`, etc.).

#### Run & Verify
```bash
cd everyday-german
npm ci                       # Requires Node.js >= 22.13.0
npm run dev                  # Starts loopback server at http://localhost:4173 (override with PORT=4174)
npm test                     # Runs Node native tests (test/*.test.mjs)
npm run check                # Syntax-checks server.mjs, src/*.js, scripts/*.mjs, test/*.mjs
```

*(Optional audio generation: copy `.env.example` to `.env`, set `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_IDS`, and `AUDIO_LIMIT=1`, then run `npm run audio:generate`.)*

---

### 4. system-design-academy

> **Directory:** [`system-design-academy/`](./system-design-academy) · **Detailed Docs:** [`system-design-academy/README.md`](./system-design-academy/README.md) · [`BRAND_ICONS.md`](./system-design-academy/BRAND_ICONS.md)

An interactive system design learning platform, visual architecture canvas, deterministic traffic/cost simulator, and local Cloud Labs workbench—available as a PWA web app and a cross-platform Electron desktop app.

#### Core Capabilities
- **6 Learning Tracks & Concept Diagrams:** Software, ML/AI, LLM/GenAI, Agentic AI, Cloud & Platform, and Security tracks with animated concept diagrams and live interactive widgets (cache hit ratio vs. latency, Little's Law, N+k fleet sizing, availability math, LLM token budgets).
- **153 Design Problems:** Build, Fix (broken designs), and Interview (45-min timer) modes with machine-checked requirements, reference solutions, and solution diffing.
- **361-Component Canvas (`@xyflow/react`):** 92 generic blocks + 269 branded AWS, Azure, GCP, Platform, Observability, CI/CD, Data, and Security icons, per-node configuration (LB algorithm/sticky sessions, cache TTL/jitter/single-flight, queue DLQ/retries, vector-DB ACLs), undo/redo, auto-layout ("Tidy"), Mermaid/JSON import, and exports to PNG, JPEG, PDF, animated GIF, Markdown+Mermaid, and JSON.
- **Deterministic Simulator & Estimator:** Capacity, latency, and cost simulation (`src/sim/engine.ts`) plus a back-of-envelope estimator.
- **Local Cloud Labs (90 Exercises):** Interactive Terraform workspaces powered by isolated local provider emulators (Podman/Docker-compatible) and an embedded `@xterm/xterm` + `node-pty` terminal.
- **AI Architect & Coach:** Multi-provider support (OpenAI, Anthropic, Gemini, OpenRouter with PKCE, custom OpenAI-compatible endpoints, and opt-in GitHub Copilot / Codex CLI local sign-in).
- **Gamification & Themes:** XP, levels, streaks with freezes, 10-tier leagues, badges, activity heatmap, spaced repetition, and 8 `tweakcn` light/dark themes (16 variants) plus original styles.

#### Architecture & Layout
- `src/content/` — Typed guides, 153 problems, 361 components, and concept diagram definitions (`diagrams.ts`).
- `src/components/` — Canvas, `ConceptDiagram.tsx`, shared `NodeGlyph.tsx`, and interactive widgets.
- `src/sim/` — Deterministic simulation engine (`engine.ts`).
- `src/themes/` — Local `tweakcn` presets (`npm run sync:themes`) with contrast-checked tokens.
- `server/`, `api/`, `functions/` — API proxy adapters for Vite dev, Vercel (`api/[...path].ts`), Cloudflare Workers (`server/worker.ts`), and Cloudflare Pages (`functions/api/[[path]].ts`).
- `electron/` & `scripts/` — Electron main process (`electron/main.mjs`), auto-updater, and local lab runner (`scripts/local-lab-runner.mjs`).

#### Run, Test & Build
```bash
cd system-design-academy
npm install
npm run dev                  # Web dev server at http://localhost:5173
npm test                     # Vitest unit tests
npx vitest run --config tests/e2e/vitest.e2e.config.ts   # E2E contract tests
npm run lint                 # Oxlint
npm run build                # TypeScript + Vite static build in dist/
npm run electron:start       # Build and launch Electron desktop app locally
npm run electron:build       # Package desktop installers into release/
```

#### Deployment & CI/CD
- **Web Targets:**
  - **Vercel:** `npm run deploy:vercel` (`vercel.json`)
  - **Cloudflare Workers:** `npm run deploy:cf-workers` (`wrangler.jsonc`)
  - **Cloudflare Pages:** `npm run deploy:cf-pages` (`public/_redirects`)
- **Desktop Installers CI:** [`.github/workflows/desktop-installers.yml`](./.github/workflows/desktop-installers.yml) builds macOS `.dmg` (Intel & Apple Silicon), Windows NSIS `.exe`, and Linux `.AppImage` with `electron-updater` metadata on `v*` tag pushes or manual `workflow_dispatch` on `main`.

---

## Contributing & Workflow Conventions

1. **Work in a feature branch** from `main` (e.g., `feat/<app>-<feature>`, `fix/<app>-<issue>`, `docs/<topic>`).
2. **Scope changes to the target app** and run that app's unit/type/lint checks before opening a PR or merging.
3. **Never commit secrets or local state** — root `.gitignore` excludes `.venv/`, `__pycache__/`, `.DS_Store`, `**/google_credentials.json`, `**/.env`, `**/data/*.db`, and `**/data/*.sqlite*`. Always keep `.env.example` free of real credentials.
