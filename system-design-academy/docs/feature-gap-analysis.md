# Historical feature gap analysis: System Design Academy vs. CodeParadox and the market

> Historical snapshot from 2026-11-26. It predates the Agentic AI, Cloud & Platform, and Security tracks, role roadmaps, company packs, paired Build/Fix IDs, and other capabilities now present. Do not use its inventory, verdict, priorities, or build sequence as current product status. Re-run the audit against current code before making roadmap decisions.

Date: 2026-11-26; status: superseded by current repository implementation.
Scope: local app at `apps/system-design-academy`, `https://codeparadox.io/roadmaps`, and 30+ competing learning products across five tracks:

1. Software system design
2. ML / AI system design
3. LLM / GenAI systems
4. AI agents / agentic AI
5. Cloud & platform engineering

---

## 1. Historical verdict (not current status)

The local app already beats most competitors on the one thing that matters: **you build a system and it is actually simulated** (capacity, latency, cost, chaos, scoring). CodeParadox and the interview-prep sites are mostly reading plus static diagrams. Codemia is the only close analog (practice + AI feedback), and it does not simulate.

The real gaps are **breadth and structure**, not depth:

- Only 3 tracks. Agentic AI and cloud/platform engineering are missing as first-class tracks.
- Only topic roadmaps. No role-based roadmaps (SWE, AI Engineer, DevOps, Data Engineer, SRE, etc.).
- No roadmap metadata (who it is for, prerequisites, estimated hours, availability).
- No paired Build/Fix problem identity, no company-specific interview packs.
- No accounts, sync, community solutions, or real leaderboards.
- No structured AI mock interviewer with a rubric and phase scoring.

Recommended order: **add the two missing tracks → add the role-roadmap layer → add company packs → add structured AI mock interview → then accounts/community.**

---

## 2. What the local app had at the time (historical inventory)

| Area | Evidence |
|---|---|
| Tracks | 3: `software`, `ml`, `llm` — `src/content/types.ts:1`, `src/content/index.ts:27-31` |
| Guides | 35 (21 software, 8 ML, 6 LLM) across `guides-software-a.ts`, `guides-software-b.ts`, `guides-ml-llm.ts` |
| Chapters | ~262 chapter objects across the 35 guides |
| Problems | 149 catalog entries (101 software, 40 ML, 8 LLM), built in `src/content/problems.ts` |
| Playable labs | 113 authored play specs across `src/content/play/b1-b4.ts` (some titles repeat across batches) |
| Components | 92 generic components in `src/content/components.ts` plus a generated brand catalog (AWS, Azure, GCP, platform/CNCF) in `brand.generated.ts` |
| Simulator | `src/sim/engine.ts` — throughput, utilisation, p95, monthly cost, requirement checks, score |
| Modes | Build, Fix (broken starting design), Interview (45-min timer, no hints/solution) — `src/pages/ProblemPage.tsx:22-23, 85-87` |
| AI coach | Provider-agnostic chat that sees canvas + simulator output — `ProblemPage.tsx:168-206` |
| Learning aids | Rich blocks (myth, formula, flow, table, quiz, FAQ, terms, steps, note, widgets), flashcards/SRS, notes, favorites, calculator, Mermaid |
| Gamification | XP, levels, 10 leagues, streaks, freezes, 13 badges — `src/store.ts:50-72` |
| Persistence | `localStorage` only, key `sda-v1` — `src/store.ts:145` |
| Delivery | Vite + React 19, PWA, Cloudflare Workers/Pages and Vercel deploy scripts |

---

## 3. CodeParadox cross-check

### 3.1 What CodeParadox has

**30 roadmaps in two families.**

Role-based (17):
SWE, Senior SWE, AI Engineer, Senior AI Engineer, Data Engineer I, Data Engineer II, Senior Data Engineer, DevOps, Senior DevOps, Infrastructure, Senior Infrastructure, Systems Admin, Data Analyst, Data Scientist, Business Analyst, Business Associate, Finance Associate.

Topic-based (11+):
Compute & Traffic, Data & Storage, Caching & Delivery, Events & Communication, Service Design & Resilience, Production Operations, Expert System Architecture, ML Data, ML Training, ML Serving, Applied LLM System Design.

**Roadmap card metadata:** `whoFor`, `prerequisites`, `estimatedHours`, availability state, ordered sections, and a problem list per section.

**Problem metadata:** code, title, difficulty, skills, estimated minutes, paired **Build** (`SSAxxxx`) and **Fix** (`FTSxxxx`) variants of the same scenario, and a Design Canvas environment.

### 3.2 What we already match or beat

| Capability | CodeParadox | Local app |
|---|---|---|
| Topic roadmaps | Yes | Yes, 7 software groups + 3 ML + 1 LLM |
| Build + Fix | Paired IDs | Build/Fix modes, but only where `broken` exists |
| Difficulty + minutes | Yes | Yes (`level`, `minutes`) |
| Design canvas | Yes | Yes, with live simulation, cost, chaos |
| Expert architecture | Yes | Yes (`expertGroups()`) |
| Progress tracking | Yes | Yes, plus XP/streaks/badges |
| AI feedback | Not core | Yes (AI coach) |
| Cost/latency simulation | No | **Yes — unique** |
| Chaos/load testing | No | **Yes — unique** |

### 3.3 What CodeParadox has that we lack

1. **Role-based roadmaps.** We only group by topic. A learner cannot say "I am a DevOps engineer" or "I am a senior AI engineer" and get a path.
2. **Roadmap metadata.** No `whoFor`, `prerequisites`, `estimatedHours`, or availability.
3. **Paired problem identity.** We have Build/Fix modes but no `SSA`/`FTS` pairing, and Fix is disabled when `broken` is absent.
4. **Two missing tracks.** Agentic AI and cloud/platform engineering are not first-class.
5. **Section-level problem lists per roadmap.** Our roadmap page links guides, not a curated ordered problem sequence.
6. **"Coming soon" / availability signaling.** Every local guide looks equally complete.

### 3.4 What we have that CodeParadox lacks

- Executable capacity/latency/cost model and requirement checks.
- Chaos and 3x load testing.
- Interview timer mode with solution hiding.
- AI coach with canvas context.
- Brand component catalog (AWS/Azure/GCP/CNCF) on the canvas.
- Rich interactive widgets and quizzes inside chapters.
- Flashcards/SRS, notes, favorites, calculator, Mermaid.

---

## 4. Five-track coverage matrix

Legend: ● strong, ◐ partial, ○ missing.

| Track | Guides | Problems | Playable | Main gap |
|---|---|---|---|---|
| Software system design | ● 21 | ● 101 | ● | Role paths, company packs, LLD/OOD, real case studies |
| ML / AI system design | ◐ 8 | ● 40 | ◐ | MLOps hands-on labs, drift/monitoring, ML platform capstone |
| LLM / GenAI systems | ◐ 6 | ○ 8 | ◐ | Prompt/context engineering, fine-tuning decision, guardrails, eval lab, semantic cache |
| Agentic AI | ○ 1 (inside LLM) | ○ 0 | ○ | Entire track: loop, tools, memory, planning, multi-agent, MCP, HITL, agent eval |
| Cloud & platform engineering | ○ 0 (scattered software guides) | ○ 0 | ○ | Entire track: K8s, IaC, GitOps, CI/CD, SLO/SRE, incidents, multi-region, DR, FinOps |

The software track is deep. The other four are where the product is incomplete against the brief.

---

## 5. Feature list to add

Priorities are about user value per unit of work, not effort alone.

### P0 — makes the five-track promise true

| # | Feature | Why / source | Where it lands |
|---|---|---|---|
| 1 | **Add `agentic` and `cloud` to `TrackId` and `TRACKS`** | CodeParadox, Codemia (Agentic AI), HF Agents, CNCF, KodeKloud | `src/content/types.ts:1`, `src/content/index.ts:27-31` |
| 2 | **Agentic AI track: 6-8 guides** — agent loop, tool use/function calling, memory & state, planning & reflection, multi-agent orchestration, MCP & integrations, human-in-the-loop, safety/prompt injection, agent observability & eval | HF Agents Course, LangChain Academy, Codemia Agentic AI, Anthropic | New `guides-agentic.ts` |
| 3 | **Agentic labs: 20-30 problems, 3-5 playable** — runaway loop, tool timeout, wrong tool selection, context overflow, multi-agent handoff, prompt-injected tool output, cost blowup per task | HF Agents, LangChain, Codemia | `problems.ts`, `play/b5.ts` |
| 4 | **Cloud & platform track: 6-8 guides** — Kubernetes & workloads, IaC/Terraform, GitOps/CI-CD, observability, SLO/error budgets, incident response, multi-region & DR, cost/FinOps | CNCF, KodeKloud, Killercoda, AWS/GCP/Azure Well-Architected | New `guides-cloud.ts` |
| 5 | **Cloud labs: 20-30 problems, 3-5 playable** — noisy neighbour, bad rollout, node loss, cross-region failover, SLO burn, Terraform drift, secret rotation, cost spike | CNCF, KodeKloud, cloud architecture centers | `problems.ts`, `play/b6.ts` |
| 6 | **Role-based roadmap layer** — `RoleRoadmap` type: `id`, `name`, `family`, `whoFor`, `prerequisites[]`, `estimatedHours`, `sections[]` (title + guide slugs + problem ids), `availability` | CodeParadox (17 role roadmaps) | New `src/content/roles.ts`, rewrite `Roadmaps.tsx` with Topic/Role tabs |
| 7 | **Roadmap metadata on cards** — who it is for, prerequisites, hours, availability badge | CodeParadox | `Roadmaps.tsx`, `TrackPage.tsx` |
| 8 | **Paired Build/Fix identity** — `buildId` / `fixId` on `Problem`, author `broken` for every playable problem, show pair on problem page | CodeParadox `SSA`/`FTS` | `types.ts`, `problems.ts`, `ProblemPage.tsx` |
| 9 | **Company interview packs** — curated sets for Meta, Google, Amazon, Uber, Stripe, Netflix, Microsoft, Atlassian; each pack = ordered problems + focus skills + loop stage | Hello Interview, Exponent, interviewing.io, DesignGurus | New `src/content/companies.ts`, filter on `Problems.tsx` |

### P1 — turns a course into a platform

| # | Feature | Why / source | Where it lands |
|---|---|---|---|
| 10 | **Structured AI mock interviewer** — phases (requirements → estimation → HLD → deep dive → trade-offs → wrap), per-phase rubric, follow-up questions, transcript + score, time pressure | InterviewReady (45-min AI mock), Hello Interview, Codemia | `src/ai/interviewer.ts`, new tab in `ProblemPage.tsx` |
| 11 | **ML/LLM evaluation lab** — paste/upload outputs, LLM-as-judge rubric, pass rate, regression vs baseline, drift view | Evidently AI, Langfuse, Made With ML | New page + `src/sim/eval.ts` |
| 12 | **Agent trace lab** — visualize plan → tool calls → observations → answer; inject loop/timeout/context-overflow; show cost per task | Langfuse, HF Agents, LangChain | New page + `agent-runtime` component config |
| 13 | **Cloud scenario labs** — K8s rollout, node failure, SLO burn, Terraform drift, incident timeline; runbook-style decisions | Killercoda, KodeKloud, CNCF | New page or simulator scenario presets |
| 14 | **Real architecture case-study library** — annotated diagrams of Uber, Netflix, Discord, Stripe, Twitter/X, WhatsApp; "what would you change" prompts | ByteByteGo, systemdesign.one, System Design Fight Club | New `cases.ts` + guide blocks |
| 15 | **Accounts + cloud sync** — optional login, sync `best`, `designs`, `chaptersRead`, `quiz`, `notes`; anonymous local mode stays default | Market standard; current gap | Cloudflare D1/KV + auth; `store.ts` adapter |
| 16 | **Community solutions + peer review** — publish a design, view others, upvote, comment, "diff against mine" | Hello Interview, Codemia, Exponent | New API + page |
| 17 | **Real leaderboards** — replace simulated rivals with weekly XP/league tables (opt-in) | Duolingo-style leagues already in `store.ts` | Backend + `Profile.tsx` |
| 18 | **Auto-generated flashcards from failed checks** — each failed requirement becomes a card; feeds existing SRS | System Design Primer (Anki), local flashcards | `Flashcards.tsx`, `store.ts` |
| 19 | **Shareable public profile / certificate** — completed roadmaps, best scores, design portfolio, verifiable link | DesignGurus, DeepLearning.AI, LangChain certs | New public route + export |

### P2 — differentiation and scale

| # | Feature | Why / source | Where it lands |
|---|---|---|---|
| 20 | **Video / animated explainers** per hard concept | ByteByteGo, InterviewReady, SDFC | Content pipeline |
| 21 | **Diagram import/export** — Terraform/K8s manifest → canvas; canvas → Terraform, C4, ADR, Mermaid | IcePanel (C4), Structurizr, Eraser | `src/components/exporters.ts` |
| 22 | **ADR / design-doc writer** — structured decision record attached to a design | IcePanel, Azure Architecture Center | New page |
| 23 | **Team / classroom mode** — cohorts, assignments, instructor dashboard | roadmap.sh teams, KodeKloud business | Backend |
| 24 | **AI roadmap generator** — "I have 6 weeks and know X" → personalized path | roadmap.sh AI generator | `src/ai/` |
| 25 | **Content authoring studio** — schema-validated MDX/JSON editor with preview | Scale need | Internal tool |
| 26 | **Offline/mobile packs** — download a track, sync later | PWA already present | Service worker |
| 27 | **Accessibility + i18n pass** — keyboard canvas, screen-reader labels, multi-language | Market standard | App-wide |

---

## 6. What to keep and press as the moat

Do not copy competitors into a reading site. The differentiators to protect and market harder:

1. **"Don't draw systems. Run them."** No researched competitor simulates capacity, latency, cost, and failure together.
2. **Chaos + 3x load testing.** Unique in this list.
3. **Build / Fix / Interview triad.** CodeParadox pairs Build/Fix; we add timed interview mode.
4. **AI coach that sees the canvas and simulator output.** Most competitors' AI is a generic chatbot or a static rubric.
5. **Local-first, no sign-up.** Keep as default even after accounts ship.
6. **Brand-accurate cloud components.** AWS/Azure/GCP/CNCF icons make designs look like real architecture reviews.

---

## 7. Suggested build sequence

1. **Track expansion (2-3 weeks):** items 1-5. Add `agentic` and `cloud` content, wire `TRACKS`, `groupsFor`, `labsFor`, `Home` counts, `TrackTabs`.
2. **Roadmap layer (1 week):** items 6-9. New `roles.ts`, Topic/Role tabs, metadata, Build/Fix pairing, company packs.
3. **Interview + labs (2-3 weeks):** items 10-13. Structured mock interviewer, eval lab, agent trace lab, cloud scenarios.
4. **Platform (3-4 weeks):** items 15-19. Auth, sync, community, leaderboards, certificates.
5. **Scale (ongoing):** items 20-27.

Ship 1-2 as a coherent release: "Five tracks, role roadmaps, company packs." That is the clearest answer to CodeParadox and the market.

---

## 8. Sources referenced

### Direct competitor / reference

- CodeParadox roadmaps — https://codeparadox.io/roadmaps
- roadmap.sh — https://roadmap.sh/
- ByteByteGo — https://bytebytego.com/
- Hello Interview — https://www.hellointerview.com/
- DesignGurus — https://www.designgurus.io/
- Codemia — https://codemia.io/
- InterviewReady — https://interviewready.io/
- Exponent — https://www.tryexponent.com/
- interviewing.io — https://interviewing.io/
- System Design Primer — https://github.com/donnemartin/system-design-primer
- System Design Fight Club — https://systemdesignfightclub.com/
- System Design One — https://www.systemdesign.one/

### AI / ML / LLM / agentic

- Chip Huyen, Designing Machine Learning Systems / AI Engineering — https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/
- DeepLearning.AI courses — https://www.deeplearning.ai/courses/
- Made With ML — https://madewithml.com/
- MLOps Zoomcamp — https://github.com/DataTalksClub/mlops-zoomcamp
- Hugging Face AI Agents Course — https://huggingface.co/learn/agents-course/unit0/introduction
- LangChain Academy — https://academy.langchain.com/
- Anthropic Claude Academy — https://academy.claude.com/
- Evidently AI ML system design — https://www.evidentlyai.com/ml-system-design
- Langfuse — https://langfuse.com/

### Cloud / platform engineering

- AWS Well-Architected — https://aws.amazon.com/architecture/well-architected/
- AWS Skill Builder — https://skillbuilder.aws/
- Google Cloud Architecture Center — https://cloud.google.com/architecture
- Google Cloud Skills Boost — https://www.cloudskillsboost.google/
- Microsoft Azure Architecture Center — https://learn.microsoft.com/en-us/azure/architecture/
- CNCF training — https://www.cncf.io/training/
- KodeKloud — https://kodekloud.com/
- Killercoda — https://killercoda.com/

### Diagram / architecture tooling

- IcePanel — https://icepanel.io/
- Excalidraw — https://excalidraw.com/
- Eraser — https://www.eraser.io/
- Structurizr — https://structurizr.com/

---

## 9. Evidence limits

- Counts are from the current working tree on 2026-11-26, not from a build artifact.
- CodeParadox structure was extracted from the public roadmap page; per-roadmap lesson contents were not exhaustively enumerated.
- Competitor feature claims are based on their public marketing/product pages, not paid accounts.
- No competitor pricing, traffic, or retention data was used.
