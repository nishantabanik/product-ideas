# SysDesignAcademy — Market Feature Research & Cloud-Lab Optimization

Date: 2026-11-27
Scope: end-to-end cross-check against `https://roadmap.sh/roadmaps` and `https://codeparadox.io/roadmaps`, a market survey of 70+ popular learning platforms across the five tracks, an audit of all 90 local cloud labs (AWS 30 / Azure 30 / GCP 30), and a licensing verdict on reusing roadmap.sh roadmaps.
Method: 9 parallel research agents; ~150 searches and direct page fetches; every claim carries a source. Local claims were verified against the working tree on 2026-11-27. Companion detail files (full per-platform tables and citations) are in `research/01`–`research/06` and `research/labs-aws|azure|gcp.md` in this repo's research workspace snapshot.

---

## 1. Executive summary

1. **The app has already executed almost the entire 2026-11-26 gap analysis.** Verified in code today: 5 tracks (`src/content/types.ts:1`), 104 guides, 193 problems, 15 role roadmaps with `whoFor`/`prerequisites`/`estimatedHours`/`availability` metadata, 8 company packs, 6 case studies, Build/Fix paired IDs, a rubric-phased AI mock interviewer (`src/ai/interviewer.ts`), EvalLab / AgentLab / CloudLab / ADR-writer / Community / Classroom / PublicProfile / Studio pages, a D1 persistence adapter, and an AI roadmap generator. What remains from that document is mostly depth (content volume per track), not structure.
2. **This report adds ~120 genuinely new features**, extracted from the platforms people actually use: ByteByteGo, Hello Interview, Codemia, SDFC, NeetCode, System Design Primer, KodeKloud, AWS Skill Builder, Microsoft Learn, Google Skills Boost, CodeCrafters, Chip Huyen / aman.ai / CS329S, DeepLearning.AI, Hugging Face, LangChain Academy, 12-factor agents, Langfuse/LangSmith, CNCF, the hyperscaler Well-Architected frameworks and cert exam guides, and more.
3. **Cloud labs: keep both tiers.** The 90 local labs are (with 15 Azure exceptions) single-service *service-literacy* labs — that is their value, and the market's tiered ladders (guided labs → challenge labs → assessments) confirm the shape. Keep them as **Tier 1 "Cloud Service Foundations"** with cheap upgrades (per-step state checks, challenge mode, clue economy, architecture framing lines, quest grouping), and build a separate **Tier 2 "System Architect Labs"**: 30 multi-service scenario labs (10 per provider) designed canvas+simulator-first, listed in §6.4.
4. **roadmap.sh: never copy.** Its LICENSE is custom-restrictive (personal use + link sharing only; redistribution, derivatives, scraping and AI training are prohibited by LICENSE and ToS). Verdict: **regenerate original roadmaps** (extend the 15 in `roles.ts` with the industry metadata schema in §7), **link out** to roadmap.sh (explicitly allowed), and never feed roadmap.sh content to the AI roadmap generator.
5. **The moat holds.** No surveyed competitor simulates capacity/latency/cost deterministically on the learner's own canvas. Every recommendation below either feeds that simulator or adds a market-standard engagement layer around it.

---

## 2. Cross-check: current app vs the two reference URLs

### 2.1 Verified current state (code, 2026-11-27)

| Area | Evidence |
|---|---|
| Tracks | 5: software, ml, llm, agentic, cloud — `src/content/types.ts:1`, `index.ts:45-51` |
| Guides | 104: 41 software + 22 ml/llm + 12 llm-extra + 8 ml-extra + 14 agentic + 15 cloud (slug counts per `guides-*.ts`) |
| Problems | 193 across `problems.ts` + 5 extra files (25 ml-extra, 16 llm-extra, 55 cloud, 53 agentic, 44 software-extra) with `buildId`/`fixId` pairing |
| Role roadmaps | 15 with full metadata (whoFor, prerequisites, estimatedHours, availability) — `roles.ts` (60 metadata hits) |
| Company packs | 8: Meta, Google, Amazon, Uber, Stripe, Netflix, Microsoft, Atlassian — `companies.ts` |
| Case studies | 6: Uber, Netflix, Discord, Stripe, Twitter/X, WhatsApp — `cases.ts` |
| Pages | Roadmaps (Topic+Role tabs, AI roadmap generator), Learning, Problems, Sandbox, Flashcards, EvalLab, AgentLab, CloudLab, LocalCloudLabs, ADR writer, Studio, Community, Classroom, PublicProfile (`src/App.tsx:211-238`) |
| AI | AI coach (multi-provider), AI Architect (Sandbox), mock interviewer with 5-phase rubric + criteria (`src/ai/interviewer.ts`), roadmap generator (`src/ai/roadmapGenerator.ts`) |
| Backend | D1 adapter with memory fallback (`server/api-routes.ts:223`), M5 tests |
| Labs | 90 local labs (30 per provider; `local-labs/index.test.ts` pins this) running on the Floci docker-compose emulator |

### 2.2 vs codeparadox.io (fetched 2026-11-27)

| CodeParadox has | App status |
|---|---|
| 3 topic tracks (Software / ML & AI / LLM & GenAI) | **Exceeded** — 5 tracks including Agentic AI and Cloud & Platform |
| Level tiers Foundations → Advanced → Expert with per-group solved counters | Present (topic groups + progress); consider making per-group "0 of 12 solved" counters visible on track cards |
| Paired Build (SSA) / Fix (FTS) problem IDs | **Matched** (`buildId`/`fixId`) |
| Roadmap card metadata (whoFor, prerequisites, estimatedHours, availability) | **Matched** (`roles.ts`) |
| "Popular Questions" curated lists with difficulty + minutes (Gold/Silver/Bronze frequency tiers) | **Missing** — add a curated "Most-asked" shelf on Problems page (§5.1 #19 frequency polls deepen this) |
| Design canvas environment | **Exceeded** — canvas + deterministic simulator + chaos |

### 2.3 vs roadmap.sh (fetched 2026-11-27; 372K GitHub stars, 3.2M registered users, 52K Discord)

| roadmap.sh has | App status |
|---|---|
| Role-based (31) + skill-based (62) + best-practices (5) roadmaps | Role ✓ (15) — consider a **skill-track two-axis taxonomy** and best-practices checklists (§7) |
| Per-node click-in content with curated resource links | Partial (guides attach to tracks; nodes lack per-node resource lists) — add `resources` per roadmap node (§7 schema) |
| "Questions" quiz banks per roadmap (JS/Node/React/Backend…) | **Missing** — §5.1 rapid quiz mode |
| Projects catalog (112 project ideas, difficulty, "N Started") | **Missing** — add a projects shelf per role roadmap (§7 schema) |
| AI Tutor per roadmap (usage-capped, Pro upsell) | Partial — §5.1 cited-corpus tutor mode is the differentiated version |
| Community roadmaps (102) + likes/ratings | Partial (custom roadmaps exist locally; no sharing/rating layer) |
| Teams: growth plans, progress comparison, skill-gap analysis | Classroom exists; skill-gap analysis is §5.5 #21 |
| PDF download per roadmap | Partial (exports exist for canvas; roadmap PDF is a small add) |
| Beginner variants (Frontend/Backend/DevOps Beginner) | **Missing** — add 2–3 absolute-beginner role roadmaps |

---

## 3. The market in one table (popularity signals verified this run)

| Platform | Signal | What to take |
|---|---|---|
| ByteByteGo | 1.4M YT subs; 1M+ newsletter; $189/yr | Step-by-step illustrated flow; 8-course bundle; "Ask Alex" book-grounded AI |
| Hello Interview | 250k+ engineers; $89/yr | Live AI mocks with hire/no-hire verdict + replay timeline with pinned coaching notes; level-calibrated expectations |
| Codemia | leading practice platform; $59–119/yr | Whiteboard practice + AI evaluation; SM-2 problem review; community submissions |
| System Design Primer (GitHub) | 379k stars | Trade-off-first summaries; Anki decks; study plans by timeline; latency tables |
| SDFC | ~100k YT subs | **Multiple competing architectures per problem** (5+ approaches) |
| Jordan Has No Life | 129k subs | Long-form internals depth + free companion notes |
| roadmap.sh | 372k stars; 3.2M users | Node-graph roadmaps; per-node resources; quizzes; projects; AI tutor; teams |
| Educative Grokking | 3.1M developers | RESHADED named framework; AI building blocks; failure case studies; AI mock rubrics |
| InterviewReady (Gaurav Sen) | 765k YT subs | Scale-a-real-shop narrative arc; new practice product (65 Qs, company evals) |
| NeetCode Pro | standard study lists | Structured lists (75→150→250); versus mode |
| Exponent (Aced) | 1M+ candidates | Role course breadth; verified interview experiences; peer mocks; job tracker |
| interviewing.io | "$50B in offers" | Anonymous mocks; AI interviewer; transcript write-ups |
| Pramp / Aced Practice | free peer mocks | Reciprocity model + structured mutual feedback forms |
| KodeKloud | 1M lab learners | Per-task checker scripts; KodeKloud Engineer persistent-company tickets |
| AWS Skill Builder / Jam | AWS official | Cloud Quest game; Jam open-ended team scenarios with clue penalty; microcredential live labs; Lab Maker (AI-generated labs) |
| Microsoft Learn / Applied Skills | MS official | Free 4h sandboxes; Applied Skills = 12–16 auto-evaluated scenario tasks → verifiable credential |
| Google Skills Boost | Google official | Temporary-credential labs with timer; quests as narrative arcs; skill badges; Cloud Hero; Arcade seasons |
| CodeCrafters | popular "build X" | Staged acceptance tests on push — the strongest validation model found |
| DeepLearning.AI / HF / LangChain Academy / Berkeley MOOC | AI official-ish | Build→evaluate pairing; certification tiers; agent-development lifecycle; green/white adversarial capstone |
| Chip Huyen / aman.ai / CS329S | canonical MLSD | 7-phase framework + talking points; case-study arc; MLOps tool tutorials |
| Evidently AI | ML observability vendor | 800-case filterable library; drift/LLM-eval courses |
| Made With ML / MLOps Zoomcamp | community standards | Design→Develop→Deploy→Iterate loop; maturity model; monitoring triad |
| CNCF / cert bodies | industry | Domain weightings (SAA 30/26/24/20; CKA Troubleshooting 30%; GCP PCA case studies 20–30%); Kubestronaut ladder; PEMM maturity model |
| FinOps Foundation | industry | Inform → Optimize → Operate phases; unit economics vocabulary |

---

## 4. NEW feature catalog — Top priorities across all tracks

Each is new relative to both the app's current features and the 27 items in `docs/feature-gap-analysis.md`. Sources in parentheses; full lists per track in §5.

| # | Feature | What it is / why it wins | Track |
|---|---|---|---|
| 1 | **Scale-stage slider** | Define 3–5 stages per problem (1k → 100M users); sliding auto-suggests component swaps (DB → replica → shards + CDN + queue) and the simulator recomputes capacity/latency/cost per stage. Turns "3× load" into a learning ladder that shows *why* components appear. (ByteByteGo/Grokking, SDFC) | Software |
| 2 | **Animated request-flow walkthrough** | A request icon travels the learner's own canvas hop-by-hop with narrated captions and accumulated latency — ByteByteGo's most-praised teaching device, computed in-app, not video. | Software |
| 3 | **Design duels** | For problems with ≥2 defensible designs, show them side-by-side as trade-off cards (consistency, cost, ops burden); user picks and defends; show when each loses. (SDFC "5+ approaches") | Software |
| 4 | **Mid-interview requirement-change events** | Deterministic curveball packs: at minute N a constraint changes ("traffic 10× from region B"); the heatstrip records how the user adapted. Trains replanning with zero AI. | Software |
| 5 | **Time-coverage heatstrip** | Track minutes per interview phase vs a 45-min budget; flag starved phases post-run. Fully offline. (Educative RESHADED, Hello Interview) | Software |
| 6 | **Level-calibrated scoring bands** | Re-score the same canvas against Mid / Senior / Staff expectation bands and show the delta. ("Is my answer good?" → "good for which level?") (Hello Interview) | Software |
| 7 | **Rapid quiz mode** | 15–20 timed MCQs per topic with per-option explanations feeding XP/SRS. Lowest-friction daily action. (SystemsExpert, GFG, roadmap.sh Questions) | Cross |
| 8 | **Pattern taxonomy + drills** | Tag every problem with reusable patterns (rate limiting, fan-out, consistent hashing, CQRS…); drill sets rotate 4–5 products sharing one pattern. (DesignGurus, AlgoMonster) | Cross |
| 9 | **Progressive hint ladder** | Hint 1 = missed requirement; hint 2 = component family; hint 3 = fog-of-war reveal of a solution region; each hint costs score. (Interview Cake) | Cross |
| 10 | **Problem-level SRS** | Extend the existing SM-2 scheduler from cards to problems: failed attempts schedule re-attempts; dashboard shows "due problems". (Codemia) | Cross |
| 11 | **Deterministic study-plan generator** | hours/week × weeks-to-interview → week-by-week plan of problems+guides with catch-up days. (Grind 75) | Cross |
| 12 | **Visual glossary** | ~200 terms each with a mini-SVG diagram, definition, and links to problems using it; ⌘K-searchable. (Primer, ByteByteGo 101) | Cross |
| 13 | **Cited-corpus tutor mode** | AI coach "grounded" toggle: answers must cite specific local guides/problems. ByteByteGo's "Ask Alex" for your own corpus. | Cross-AI |
| 14 | **Estimation sprint drills** | 90-second back-of-envelope sprints with tolerance bands + powers-of-two cheatsheet; streaks feed XP. | Software |
| 15 | **MLSD 7-phase rubric** | Score ML designs on clarify → frame → data → model → eval → serve → monitor with aman.ai talking points per phase. | ML/AI |
| 16 | **Training-serving skew checker** | Simulator rule flags future-feature leakage / train≠serve paths with a red edge. Nobody teaches this interactively. (Feast) | ML/AI |
| 17 | **Drift dashboard widget** | PSI/KL vs reference window, alert threshold, incident→retrain timeline. (Evidently, MLOps Zoomcamp M5) | ML/AI |
| 18 | **Deployment-mode tradeoff simulator** | Batch/online/streaming toggle changing latency, freshness, $/prediction; plus shadow→canary→full promotion with metric gates. (MLOps Zoomcamp M4) | ML/AI |
| 19 | **Agent Loop Simulator** | Deterministic agent run emitting synthetic gen_ai-style traces (LLM steps, tool calls, retries) — the engine behind trace drills, cost dashboards and evals. | Agentic |
| 20 | **Cost-per-Task Dashboard** | Tokens/$ per step/retry/task; cost becomes a scored requirement dimension. No competitor scores cost-per-task. | Agentic |
| 21 | **Context-Window Tetris** | Pack system prompt + tool schemas + history + RAG under a token budget; compaction actions. Deepens the token widget into a game. (12-factor, MS context-engineering lesson) | LLM |
| 22 | **MCP Playground** | Mock MCP servers in-app: browse tools/resources/prompts, inspect schemas, wire into canvas designs. (MCP spec, HF MCP course) | Agentic |
| 23 | **Prompt-Injection Gauntlet + Guardrail Stack Builder** | Level-ladder attacks (direct/indirect/extraction) vs layered guardrails (relevance/safety/PII/moderation); score = blocked − false positives. (OpenAI guide, Lakera) | Agentic |
| 24 | **Per-step Floci state checks** | Every lab step gets a deterministic checker against emulator state ("bucket exists AND versioning on"), pass/fail + diff. Biggest single upgrade available for the 90 labs. (KodeKloud/Qwiklabs) | Cloud labs |
| 25 | **Challenge mode + clue economy** | Same labs, steps hidden: goal + validator only; full XP only with zero hints. (AWS Jam) | Cloud labs |
| 26 | **Domain-weighted cert ladders** | Study paths for SAA/SAP/AZ-305/GCP PCA/CKA/CKS/Terraform with official weightings as coverage meters (SAA 30/26/24/20; CKA Troubleshooting 30%). Weightings verified from official exam guides. | Cloud |
| 27 | **Incident Command simulator** | Page → SEV triage → roles → comms timeline → auto-postmortem, reusing the 45-min timer; graded on comms patterns. (PagerDuty, Jeli) | Cloud |
| 28 | **Quest chains for labs** | Regroup the 90 labs into named 3–6-lab quests, each quest page stating the architecture story the sequence builds. (Skills Boost quests) | Cloud labs |

---

## 5. Full per-track feature lists

### 5.1 Software system design (28 — from ByteByteGo, Hello Interview, Codemia, SDFC, NeetCode, Primer, TIH, GFG, Interview Cake, LeetCode, Aced, GreatFrontEnd)

1. Scale-stage slider (§4.1) · 2. Animated request-flow walkthrough (§4.2) · 3. Design duels (§4.3) · 4. Mid-interview requirement-change events (§4.4) · 5. Time-coverage heatstrip (§4.5) · 6. Level-calibrated scoring bands (§4.6) · 7. Estimation sprint drills (§4.14)
8. **Freehand whiteboard layer** — pen/highlighter over the canvas in Interview mode for realism; strokes export with the canvas. (Codemia, interviewing.io)
9. **Annotated failure gallery** — curated failing designs with interviewer-style annotations ("what a Meta E4 vs E6 would say") and the smallest fix. (interviewing.io transcript culture)
10. **Structured feedback forms (self/peer)** — rubric forms with per-axis 1–4 scores attachable to Interview attempts. (Pramp mutual feedback, Hello Interview competencies)
11. **Peer mock scheduler** — opt-in 1:1 reciprocity via shareable links; interviewer gets a question pack; both return structured feedback. (Pramp)
12. **Async design battles** — exchange a canvas link, both build, each grades the other. (NeetCode versus mode)
13. **Attempt replay timeline** — record Interview attempts locally (canvas op-log + optional audio), scrub board+transcript in sync, coach notes pinned at the moment they triggered. (Hello Interview Live)
14. **Attempt replay library** — optional shareable replays (like interviewing.io's famous transcript write-ups).
15. **Interview-question frequency polls** — community votes on what company X asked recently; frequency badge on company packs (the feature people pay LeetCode Premium for).
16. **Interview-experience report library** — structured company → round → questions → outcome reports, filterable by track/level. (GFG, Aced)
17. **Behavioral STAR bank** — engineering STAR templates + self-review checklist. (TIH, Aced)
18. **Frontend & mobile design track** — offline-first sync, state at scale, rendering pipelines; ByteByteGo ships it, nobody lets you practice it interactively.
19. **"Most-asked" curated shelf** — Gold/Silver/Bronze frequency tiers on Problems page (CodeParadox pattern).
20. **Anki/CSV export** of flashcards and pattern tags. (Primer)
21. **Interactive HTML export** — canvas exports as explorable HTML with clickable component notes. (Educative interactivity, roadmap.sh downloads)
22. **Rapid quiz mode** (§4.7) · 23. **Pattern taxonomy + drills** (§4.8) · 24. **Progressive hint ladder** (§4.9) · 25. **Problem-level SRS** (§4.10) · 26. **Study-plan generator** (§4.11) · 27. **Visual glossary** (§4.12) · 28. **Outcome tracker** — private local log of applications/stages/offers correlated with practice volume. (Aced job tracker)

### 5.2 ML & AI system design (22 — from Chip Huyen, aman.ai, CS329S, Alex Xu MLSD, Evidently, Made With ML, MLOps/ML Zoomcamps, Feast, MLflow, W&B, cert paths)

P0: 1. MLSD 7-phase rubric (§4.15) · 2. Training-serving skew / point-in-time checker (§4.16) · 3. **Metric-pick drill** — given task type, pick correct metrics from a distractor set (AUC vs PR-AUC vs mAP@k vs NDCG), scored. · 4. Drift dashboard widget (§4.17) · 5. Deployment-mode tradeoff simulator (§4.18) · 6. **Shadow/canary/A-B promotion simulator** with metric gates and rollback edges.

P1: 7. **Canonical case-family pack** — ensure all 10 Alex Xu archetypes exist (visual search+ANN, plate blurring/IOU, two-tower rec, ad CTR+factorization machines, GNN PYMK…). 8. **Feature-store widget + components** (entity/FeatureView/FeatureService, TTL, materialization, freshness). 9. **Three-layer monitoring template** (infra / data-quality / model-quality lanes). 10. **Model registry lifecycle widget** (stage gates, approvals, rollback). 11. **Continual-learning trigger loop editor** (monitor → trigger → retrain → deploy as a first-class loop). 12. **MLOps maturity score** as a simulator verdict (Level 0–2). 13. **$ /1k-predictions + GPU-utilization widgets**. 14. **Retrieval-stack visualizer** (two-tower → ANN → ranker). 15. **Objective-framing builder** (pointwise/pairwise/listwise; penalize unfalsifiable framings like "increase engagement").

P2: 16. **Data/labeling strategy drill** (sources, labeling, imbalance, privacy). 17. **Lineage & versioning chain** in exports (dataset → feature-set → model → eval → promotion). 18. **MLOps tool-selection drill** ("which tool and why"). 19. **Cloud-ML parity maps** (SageMaker vs Vertex vs Azure ML for one problem). 20. **AI-engineering case family** (RAG vs fine-tune decision + LLM-as-judge loop). 21. **Cert-mode quiz banks** (AWS MLA-C01 / DP-100 / GCP PML-E domains). 22. **Design-evolution replay** (design v1 → company's published evolution + incident → patch it). (CS329S Airbnb case, Evidently case DB)

### 5.3 LLM/GenAI + Agentic AI (30 — from DeepLearning.AI, HF Agents/MCP courses, LangChain Academy, Anthropic, OpenAI agent guide, Microsoft Agents-for-Beginners, Berkeley MOOC, 12-factor agents, MCP/A2A specs, Langfuse/LangSmith/Braintrust, E2B, τ-bench/GAIA, Codemia)

Trace & economics: 1. Agent Loop Simulator (§4.19) · 2. **Trace Diagnosis Drills** — find root cause in a failed synthetic trace (schema ambiguity, context overflow, hallucinated param), Fix-style. · 3. Cost-per-Task Dashboard (§4.20) · 4. **Model Routing Game** — assign model tiers per step under budget/latency; eval-gated downshifting. (OpenAI guide) · 5. **Gateway Chaos Lab** — inject 429s/latency; configure fallbacks, semantic cache, budget caps.

Context & prompting: 6. Context-Window Tetris (§4.21) · 7. **Prompt Versioning & Risk Diff** — deterministic flags for lost constraints/ambiguity. · 8. **Small-Focused-Agents refactor drills** — split an overloaded fat agent. (OpenAI tool-overload guidance)

Protocols & tools: 9. MCP Playground (§4.22) · 10. **A2A Agent Card builder** + MCP-vs-A2A-vs-direct-tool decision drills. · 11. **Tool Schema Golf** — fewest tokens, zero deterministic misuse in traces.

HITL & control flow: 12. **HITL Checkpoint Trainer** — approve/reject/edit decision drills against policy (refund > $200 needs approval). · 13. **Control-Flow Owner Lab** — same task three ways: framework loop, hand-written loop, workflow graph; compare determinism/debuggability/cost. (12-factor #6–#8)

Safety: 14. Guardrail Stack Builder + 15. Prompt-Injection Gauntlet (§4.23) · 16. **Agent Security Checklist + Sandbox Tradeoff Lab** — microVM vs gVisor vs none with latency/cost curves. (E2B, MS lesson 18)

Evals & regression: 17. **Eval Rubric Studio** — rubrics + golden sets, deterministic judge (or live via user keys), per-component scores. · 18. **Regression Monitor Drill** — spot which golden-set cases regressed before "shipping". · 19. **Eval Noise & Error-Bars mini-module** — why one eval run lies. (Berkeley lecture)

RAG & fine-tuning: 20. **RAG Pipeline Lab** — chunk-size slider, hybrid BM25+dense, rerank toggle; deterministic recall@k on a fixed corpus. · 21. **Agentic RAG / GraphRAG decision lab**. · 22. **Fine-Tune Decision Calculator** — prompt vs RAG vs LoRA vs full-FT across data volume/drift/latency/cost. · 23. **Long-context vs RAG vs Compaction lab**.

Memory & multi-agent: 24. **Memory Design Lab** — representation (blocks/vector/temporal KG) + write policy + decay policy, then a memory-poisoning attack. (Mem0/Letta/Zep, MS lesson 13) · 25. **Multi-Agent Topology Designer** — supervisor (agents-as-tools) vs decentralized handoffs; simulate message storms/deadlocks.

Benchmarks & capstones: 26. **Benchmark Gauntlet** — GAIA-style multi-step tasks + τ-bench-style dual-control with a user simulator; leaderboard. · 27. **Adversary Lab (green/white agent)** — build a defender; scripted attackers produce structured risk reports compared across iterations. (Berkeley two-phase capstone) · 28. **Agent Spec → Canvas Import** — paste a pseudo OpenAI-SDK/ADK spec, get the topology.

Production ops: 29. **Production Readiness Scorecard** — 12-factor audit of any saved design → radar score + gap list. · 30. **LLM/Agent incident postmortems** — 6 case studies in existing `cases.ts` format (refund-agent overreach, injection-led exfiltration, runaway-loop cost blowup).

Curriculum order the research supports — LLM track: foundations → context engineering → function calling → RAG (basic→agentic) → evals & noise → cost/routing → fine-tune decisions → inference infra → production. Agentic track: loop & tools → patterns → protocols (MCP/A2A) → memory → HITL → safety → observability & evals → deployment → adversarial capstone. (Patterns-before-protocols-before-production: MS 18 lessons; evals mid-course: Berkeley; build→observe→fix→regress: LangChain Academy.)

### 5.4 Cloud & platform engineering (21 — from cert exam guides, CNCF, PEMM, Backstage/Port/Humanitec/CNOE, SRE books, PagerDuty/Jeli, chaos principles, Well-Architected, FinOps)

1. Domain-weighted cert ladders (§4.26) · 2. **Kubestronaut-style meta-badge** across five K8s-adjacent areas. · 3. **Trail-Map Journey mode** — unlockable 10-stage enterprise adoption path auto-assigning existing content. · 4. **PEMM maturity self-assessment** (4 levels × 5 dimensions → recommended content). · 5. **Golden-path template designer** — Backstage-style scaffolder template as a graded problem. · 6. **IDP component pack + "assemble the platform" problems** (portal, orchestrator, Argo CD, Crossplane, Vault; 3 maturity levels; reference answers modeled on Port blueprints/Humanitec RA/CNOE idpBuilder). · 7. Incident Command simulator (§4.27) · 8. **Self-testing runbooks** — Fix mode requires a runbook; the app replays the incident and passes only if following it resolves the state. · 9. **SLO/error-budget trainer** — SLIs/SLOs, burn rates, multi-window alerts, deploy-freeze policy. · 10. **Game-day mode** — scheduled chaos chaining existing chaos+3× load+incident command; scored on MTTR. · 11. **Chaos experiment designer** graded against the Principles-of-Chaos checklist. · 12. **Multi-cloud parity exercises** — same brief on AWS/Azure/GCP with an equivalence matrix; cross-links the 3 lab sets. · 13. **WAFR review mode** — run a Well-Architected review on your own canvas; pillar questionnaires → High/Medium risk findings → improvement milestones. · 14. **FinOps budget mode** — unit-economics target, commitment/spot planning, anomaly alerts; Inform→Optimize→Operate phases; "cut cost 40% without breaking the SLO" quest. · 15. **Case-study exam mode** — persistent company brief split-screen with 10–15 questions (GCP PCA style, 20–30% of that exam). · 16. **Constraint-injection scenarios** — mid-problem events (region loss, budget −50%, org split). · 17. **Broken-manifest debug labs** — CrashLoopBackOff/OOMKilled/Pending states + synthetic event feed (CKA Troubleshooting = 30%). · 18. **Policy-as-code gate** — PSA/PSS + OPA/CEL checks before "deploy" (CKS supply-chain 20%). · 19. **GitOps drift quiz** — desired-vs-live diff; classify per the 4 OpenGitOps principles. · 20. **Observability method matcher** — RED vs USE vs golden signals dashboard assembly. · 21. **Skill-gap heat planner** — self-rated confidence × official domain weights → weekly plan + exam countdown.

### 5.5 Cross-cutting engagement & monetization patterns from lab platforms (22 — from AWS Skill Builder/Jam, MS Learn, Skills Boost, ACG, KodeKloud, Killercoda, LabEx, PWD, CodeCrafters, Boot.dev, Cloud Resume Challenge, HashiCorp, FinOps)

Validation: 1. Per-step state checks (§4.24) · 2. Challenge mode (§4.25) · 3. Clue-penalty XP · 4. **Break-fix seeded-fault labs** — emulator boots from a broken snapshot; passes only on correct repair (the chaos engine is the ready-made fault injector). · 5. **Staged acceptance tests on the IaC path** — each Terraform/Pulumi stage ships an acceptance suite run against Floci state on apply (CodeCrafters model). · 6. **Timed multi-task assessment → shareable certificate** (AWS Microcredentials / MS Applied Skills).

Structure: 7. **Hard timer + no-pause + grace period** with state wipe on end. · 8. **Guided ↔ playground split** — "Floci Free Play": open emulator, no objectives, cost meter running. · 9. Quest chains (§4.28) · 10. **Sandbox-or-local fork** — third lab mode running against the repo's docker-compose on the user's machine. · 11. **AI-generated lab drafts + in-lab Learning Assistant** that reads current Floci state when explaining errors (AWS Lab Maker). · 12. **Interleaved knowledge checks** — 2–3 concept checks between lab phases; failures push into SRS. · 13. **Task-ticket ops mode** — "Floci Ops": one persistent simulated company; daily work-order tickets against evolving infrastructure (KodeKloud Engineer).

Architecture teaching: 14. **Composition game** — Card Clash pattern on the drag-drop canvas: business scenario in, deterministic simulator scores the composition. · 15. **Requirements-gathering prelude** — AI client with vague requirements; the validator then enforces exactly the constraints extracted. · 16. **Whole-system capstone with public artifact** — Cloud Resume Challenge on Floci: canvas + IaC bundle + architecture doc, portfolio-ready, zero billing. · 17. **Build-the-internals labs** — mini-S3/SQS against a spec test suite (CodeCrafters).

Gamification/credentials: 18. **Team events with live scoreboard** (Jam Events). · 19. **Public verifiable badges** for quests/assessments. · 20. **Recertification by doing** — SRS decay triggers a hands-on refresh quest instead of re-reading (Cloud Quest Recertify). · 21. **XP economy with penalties + seasonal arcade** (Jam clue penalty, Boot.dev boss fights). · 22. **Free-entry ladder** — foundational quest free, advanced + assessments paid (pricing pattern evidence: ByteByteGo $189/yr, Hello Interview $89/yr, KodeKloud/ACG subs; single-purchase alternatives: NeetCode lifetime $297, sysdesignprep $10.50/mock).

Key structural finding: every platform that teaches system architecture well (Jam, Applied Skills, Microcredentials, CodeCrafters, Cloud Resume) also has the deepest validation; weak validation correlates with mechanics-only teaching. A local deterministic emulator makes the expensive part (state-checking infrastructure) free — press that advantage.

---

## 6. Cloud labs: optimization for system-level architecting

### 6.1 What the 90 labs are today (verified)

| Fact | Evidence |
|---|---|
| 90 labs total, 30 per provider (AWS = `aws-s3-local` + aws-02…aws-30; Azure 30 slugs; GCP = `gcp-pubsub-local` + 29) | `local-labs/index.ts`, `index.test.ts` pins 90/30-per-provider |
| Every lab is single-service: create/config/inspect one resource (+IAM support), nothing ever flows between two services | per-lab tables in `research/labs-*.md`; Terraform census of all 29 AWS `main.tf` (31 resource blocks, zero ALB/Lambda/DLQ/rules/records) |
| IaC status: 89 of 90 Terraform paths `unverified` (authored, never run); only `aws-s3-local` is `supported` (live-tested). All Pulumi paths are empty stubs | `azure.ts:43-44` ("Apply, verification and destroy await a live emulator run"), `gcp.ts:39-44`, AWS factory constants |
| GUI paths `partial` everywhere; steps checked against Floci 2.5.0 / AZ 0.17.0 / GCP 0.13.0 *source*, not live runs | lab notes arrays |
| Minutes: 20 hardcoded in AWS and GCP factories; Azure varies 20–35 | `aws-catalog.ts`, `gcp.ts:28`, `azure.ts` |
| No tier field exists in `LocalCloudLab` | `types.ts` |
| **Privacy flag:** `draft.ts` contains Azure `client_secret` and GCP `access_token` placeholder fields — must not ship in public exports | `draft.ts` read directly |
| Azure quirk: 3 labs drive the emulator **data plane** via `curl` inside `terraform_data` (cosmos, app-config, vault trio) — not real AzureRM resources | `public/labs/local-cloud/azure/terraform/cosmos.tf` |

### 6.2 The verdict: keep two tiers (your "or not?" question — answered)

**Yes — keep the current labs as Tier 1 "Cloud Service Foundations" and build a separate Tier 2 "System Architect Labs" section.** Reasons:

1. **The 90 labs are the vocabulary, not the architecture.** 75 of 90 are pure single-resource mechanics; forcing architecture context into "cycle a VM's power state" would be artificial. But the architect labs *assume* this vocabulary — SQS visibility timeout is exactly the prerequisite for a DLQ/redrive design lab.
2. **Market evidence favors ladders.** ACG guided-lab-vs-playground split, KodeKloud labs-vs-playgrounds-vs-Engineer, Skills Boost quests, AWS Builder Labs → Jam → Microcredentials, MS modules → Applied Skills. Every major platform separates on-ramp from scenario.
3. **15 labs already contain real design decisions** (Azure: partition keys, CIDR plans, probe design, priority rules, dedup windows, private-only data planes) and **19 more GCP labs graduate with framing alone** — promote these inside Tier 1 by adding a one-line "architecture decision" framing + a simulator mapping, not a rewrite.
4. **Floci constraints decide the Tier-2 runtime model.** A single-service local emulator cannot run multi-service traffic, and the AWS census proves the async path (DLQ, rules, records) was never authored. Tier 2 should therefore be **canvas+simulator-first** (deterministic architecture scoring, chaos, 3× load — the app's unique moat), with Floci IaC paths added where the emulator actually supports them. This also keeps Tier 2 shippable now.

### 6.3 Tier-1 optimization blueprint (cheap, high impact)

1. Add `tier: 'foundation' | 'architect'` and `archConcept?: string` to `LocalCloudLab`; one-line architecture framing on the 40 promotion candidates (the 6 AWS near-misses aws-03/09/11/20/21/26 + aws-22, the 15 Azure arch-relevant, the 19 GCP promote-labs).
2. Per-step state checks (§4.24) — start with the 6 AWS near-misses and all Azure labs (they have the most decision content).
3. Challenge mode + clue economy (§4.25) on all 90.
4. Quest chains (§4.28): e.g. "Event-Driven Ingest" = aws-03 → aws-06 → aws-11 → aws-26 → aws-arch-02; "Private Data Plane" = azure-vnet → azure-subnet → azure-private-dns → azure-private-endpoint → azure-arch-02.
5. Break-fix variants for the 12 strongest labs using the chaos engine as the fault injector.
6. Run one representative `.tf` per provider against Floci to start retiring the 89-lab verification debt; then decide Pulumi: backfill or hide the dead tab.
7. Vary `minutes` on AWS/GCP (mechanics ≠ 20 min for IAM policies vs bucket prefixes).
8. Scrub the credential-shaped fields from `draft.ts` before any export/publish.

### 6.4 Tier 2 — 30 proposed "System Architect Labs" (10 per provider)

**AWS** (feasibility A = uses already-emulated services, B = verify attribute/endpoint first, C = needs new emulation):
1. **aws-arch-01 Spiky checkout** — insert SQS between edge and workers at 3× load; size visibility timeout to processing time; scale on backlog depth. (B — the single most important lab to unblock)
2. **aws-arch-02 Poison-pill quarantine** — SQS DLQ + redrive + alarm + replay. (B)
3. **aws-arch-03 Fan-out isolation** — SNS → two queues; stop one consumer, prove the other unaffected. (A/B)
4. **aws-arch-04 Shard hot-spot** — Kinesis composite re-key under skewed tenant load. (B)
5. **aws-arch-05 Scheduled reconciliation, idempotently** — Scheduler + SQS + DynamoDB conditional write; twice-fire, exactly-once effect. (A)
6. **aws-arch-06 DNS failover** — Route53 records + health checks; measure recovery vs TTL. (C)
7. **aws-arch-07 Query-cost containment** — S3 partitioning + Athena workgroup caps; compare scanned bytes/cost. (A/B)
8. **aws-arch-08 Config kill switch** — AppConfig versioned deploy + latency alarm; compare MTTR of config vs code rollback. (A/B)
9. **aws-arch-09 Orchestrate the refund** — Step Functions Retry/Catch vs SQS redrive under identical failures. (B)
10. **aws-arch-10 Tenant isolation** — pool-per-tenant + scoped prefixes + least-privilege role; prove cross-tenant denial. (A/B)
Suggested authoring order: 5 → 2 → 3 → 1 → rest.

**Azure** (none require new Floci services — control-plane modeling + canvas + simulator):
1. **Paired-Region Failover** — SQL failover group + GRS + Traffic Manager; RTO 15 / RPO 5; discover DNS TTL dominates RTO.
2. **Hub-and-Spoke with Central Firewall Egress** — three spokes, zero public data endpoints, per-GB inspection cost.
3. **Cosmos Partition-Hot Fix** — hot tenant 429s at 3× load; synthetic key + dual-write migration.
4. **Service Bus Order Saga** — dedup window vs retry storms; idempotency keys, bounded backoff, DLQ drain, compensation.
5. **App Gateway WAF Rollout** — detection → prevention with false-positive budget and error-burn guard.
6. **Private AKS Baseline** — private AKS + ACR + managed identity + Cosmos private endpoint; 3× load autoscale.
7. **Read-Scale Tiering for a Hot Catalog** — SQL replica + Redis; TTL-vs-consistency decision for price data.
8. **Telemetry Ingest at 3× Load** — Event Hubs partitions = consumer parallelism; overflow to cold storage for replay.
9. **Multi-Tenant SaaS Isolation** — APIM per-tenant quotas + tenant-partitioned Cosmos + per-tenant config labels.
10. **Landing Zone Governance** — management groups + Azure Policy + RBAC scopes; deny public storage, no subscription-scope Contributor.

**GCP** (canvas+simulator-first so they ship before Floci gains endpoints):
1. **Global LB failover** — one anycast IP, two Cloud Run regions, Armor + DNS; chaos kills a region, error rate stays <0.1%.
2. **Pub/Sub → Dataflow → BigQuery pipeline** — 20k msg/s at 3× load; DLQ; partition correctness; cost ∝ scanned bytes.
3. **Cloud Run autoscale vs DB bottleneck** — max-instances × connection ceiling; cache flips 429 rate >15% → <1%.
4. **Spanner vs Cloud SQL decision lab** — 99.999% dual-region + zero RPO vs cheap single-region writes; justify ~5–10× cost.
5. **VPC-SC perimeter** — dry-run then enforce; stolen-credential exfiltration blocked and logged.
6. **Canary event flow** — Eventarc → Cloud Run 5/95 traffic split; bad revision burns 5% not 100%; auto-rollback <2 min.
7. **Cache-stampede** — Memorystore flush at 3× load; coalescing + waiting room + rate limits keep the DB alive.
8. **Regional GKE multi-tenant** — node-pool isolation, PDB chaos, NAT-only egress.
9. **DR RPO/RTO on a budget** — region loss with cross-region replica + dual-region GCS; warm vs cold cost ≥3× justified.
10. **FinOps budget guardrail** — partition filters + reservations + scale-to-zero + lifecycle rules; −40% cost with <10% latency regression.

### 6.5 Coverage gaps the Tier-2 set must eventually close (from the resource census)

- **AWS:** no synchronous request path (0 ALB/Lambda/ECS-task), no message ever flows (0 DLQ/rules/subscriptions/notifications), no resilience/global layer (0 failover records, autoscaling, replicas, cache), no RDS at all.
- **Azure:** zero global edge/WAF (Front Door), zero multi-region DR (Cosmos multi-region, failover groups, paired regions), zero compute/observability (AKS, Functions, APIM, Monitor); all 30 Terraform paths unverified and Pulumi dead.
- **GCP:** no edge/global serving (Cloud LB/CDN/DNS/Armor), no data-engine tradeoffs (Spanner/Memorystore/Firestore/Bigtable), no stream processing (Dataflow) or Pub/Sub DLQ/ordering; observability = metrics only (no Logging/Trace).
- All three: 0 labs exercise org-scale governance or FinOps mechanics; the `gcp-migration-landing-zone` and `finops-cloud-cost-engineering` guides have zero labs behind them.

### 6.6 Full per-lab audit tables

Compressed from the three audit files (full 9-column versions with feasibility, failure scenarios, and simulator checks in `research/labs-aws.md`, `labs-azure.md`, `labs-gcp.md`). Tier decision = what to do.

**AWS (30)**

| id | title | decision | architecture reframe |
|---|---|---|---|
| aws-s3-local | S3: Create, Upload, Read Back | Tier 1 (reference lab; only live-verified IaC path) | baseline emulator lab; copy its provider block for new labs |
| aws-02 | S3: Organize objects with prefixes | Tier 1 | key namespace = partitioning/lifecycle decision; listing cost |
| aws-03 ✱ | SQS: visibility timeout | Tier 1 + framing | consumer backpressure + at-least-once redelivery → queue + Little's Law + DLQ |
| aws-04 | SQS: delivery delay | Tier 1 | temporal decoupling; arrival-rate shaping |
| aws-05 | SQS: purge queue | Tier 1 | backlog runbook: drain vs recreate after bad release |
| aws-06 | SNS: topics per channel | Tier 1 | one topic per event type bounds subscription blast radius |
| aws-07 | DynamoDB: read by partition key | Tier 1 | access pattern = key design = routing decision |
| aws-08 | DynamoDB: sort-key range | Tier 1 | composite keys encode one-to-many/time-series access |
| aws-09 ✱ | Kinesis: shard count | Tier 1 + framing | shard = throughput unit; capacity math under 3× load |
| aws-10 | CloudWatch Logs: prefix filter | Tier 1 | log taxonomy is an observability-architecture decision |
| aws-11 ✱ | EventBridge: order bus | Tier 1 + framing | bus-per-domain isolates routing per bounded context |
| aws-12 | Parameter Store: env config | Tier 1 | externalized env-scoped config |
| aws-13 | Secrets Manager: versioned value | Tier 1 | rotation lifecycle replaces static credentials |
| aws-14 | KMS: encrypt/decrypt | Tier 1 | envelope encryption; key/data separation |
| aws-15 | IAM: service trust | Tier 1 | workload identity; confused-deputy defense |
| aws-16 | IAM: least-privilege policy | Tier 1 | blast-radius minimization |
| aws-17 | ECR: immutable tags | Tier 1 | supply-chain pinning |
| aws-18 | ECS: empty cluster | Tier 1 | compute pool as scheduling domain |
| aws-19 | API Gateway: REST boundary | Tier 1 | managed edge with auth+throttling (routes out of scope — flag) |
| aws-20 ✱ | Step Functions: workflow shell | Tier 1 + framing | orchestration owns flow state |
| aws-21 ✱ | CloudWatch: threshold alarm | Tier 1 + framing | backlog as health signal; alarm that can never fire — flag |
| aws-22 ✱ | CloudFormation: stack lifecycle | Tier 1 + framing | stack = unit of deployment and cleanup; drift |
| aws-23 | AppConfig: hosted version | Tier 1 | config deploy decoupled from code; kill switch |
| aws-24 | Cognito: pools per tenant | Tier 1 | identity-layer tenant isolation |
| aws-25 | Route 53: undelegated zone | Tier 1 | DNS as global traffic control (records/health checks absent — feeds arch-06) |
| aws-26 ✱ | Scheduler: disabled schedule | Tier 1 + framing | scheduled work as distributed job; cron SPOF |
| aws-27 | Athena: workgroup result location | Tier 1 | query governance; scan-cost isolation |
| aws-28 | CodeBuild: source-free project | Tier 1 | build as reproducible pipeline step |
| aws-29 | ACM: certificate SANs | Tier 1 | managed TLS lifecycle at the edge |
| aws-30 | IAM: user without credentials | Tier 1 | human vs machine identity; audit attribution |

**Azure (30)** — 15 stay basic, 15 promote with framing (all Terraform unverified, Pulumi empty):

| slug | title | decision | architecture reframe |
|---|---|---|---|
| blob | Blob Storage on Floci | basic | data-lake landing zone; corruption/deletion recovery |
| blob-prefix | Browse by Prefix | promote | key schema = partitioning; hot-prefix ceilings; 3× load per prefix |
| blob-copy | Copy to Archive Container | basic | immutable audit copy; archive vs backup |
| queue | Work vs Retry Queues | basic | seed of retry/DLQ separation; poison ping-pong |
| table | Row Key Across Partitions | promote | composite-key design; cross-partition fan-out cost; hot warehouse |
| vnet | Reserve VNet Address Space | basic | IP plan precedes first subnet; peering exhaustion |
| subnet | Frontend/Backend Subnets | promote | tier segmentation; lateral-movement defense |
| nic | Worker NIC Dynamic IP | basic | name-based discovery; never hardcode addresses |
| nsg | NSG Rules & Priorities | promote | rule ordering + least-privilege ingress; shadowed rules |
| public-ip | Static IP Unattached | basic | address strategy; allowlist churn |
| load-balancer | TCP LB Rule + Health Probe | promote | probe design: port vs function; dead-target 5xx; availability widget |
| application-gateway | HTTP App Gateway Listener | promote | L7 edge selection; feeds WAF-rollout arch lab |
| private-dns | Private DNS Zone Link | promote | internal naming standard; split-horizon DNS |
| private-endpoint | Blob via Private Link | promote | private-only data plane; exfiltration chaos check — strongest security reframe |
| vm | Cycle VM Power State | basic | pets-vs-cattle; golden images |
| identity | Managed Identity IDs | basic | workload identity; one identity = one blast radius |
| rbac | Reader at RG Scope | promote | scope-minimality design; estate-wide compromise risk |
| registry | Registry Admin Disabled | basic | supply-chain entry point |
| cache | Redis Connection Settings | basic | cache tier choice; TLS-only |
| sql | SQL Server + Orders DB | basic | estate topology; pooling/noisy neighbor |
| sql-firewall | Small-Range SQL Firewall | promote | data-tier boundary; "Allow Azure services" bypass decision |
| event-grid | CloudEvents Topic | promote | wire-schema portability; schema drift; filtered fan-out |
| event-hubs | Partitions & Retention | promote | partitions = max parallelism; retention vs lag = data loss |
| service-bus | Duplicate Detection | promote | dedup window vs retry storms; saga core |
| cosmos | Partition by Customer | promote | partition-key economics; hot-tenant 429s — strongest Azure reframe |
| app-config | Labels for Checkout Settings | promote | runtime config strategy; env drift; flags |
| secret | Key Vault Version History | basic | rotation cadence; purge is permanent |
| rsa | RSA Key Round-Trip | basic | envelope encryption; key loss = ciphertext loss |
| certificate | Self-Signed Cert with SAN | basic | TLS lifecycle; renewal automation |
| deployment | Incremental ARM Deployment | basic | IaC mode semantics; drift detection |

**GCP (30)** — 11 stay basic, 19 promote with framing:

| id | title | decision | architecture reframe |
|---|---|---|---|
| gcp-pubsub-local | Publish/Receive Pub/Sub | basic | minimum event contract; ack deadline |
| pubsub-fanout | Fan out to Consumers | promote | carve boundaries by subscription; cascade isolation |
| pubsub-filter | Filter by Attributes | promote | topic-sprawl vs filter-sprawl tradeoff |
| pubsub-topic-iam | Publisher/Viewer Grants | promote | trust boundary per stream; forged-event defense |
| storage-download | Upload/Recover by Key | basic | durability layer behind uploads |
| storage-prefixes | Tenant Prefixes | promote | tenancy partitioning decision; listing storms |
| storage-promotion | Cross-Bucket Copy | promote | immutable artifact promotion; staging drift |
| storage-versioning | Recover Prior Generation | promote | ransomware/overwrite recovery; RPO math |
| bigquery-dataset | Analytics Dataset Boundary | basic | dataset per domain = access/billing boundary |
| bigquery-schema | Typed Order Record | basic | typed schema as contract; float-money bugs |
| bigquery-partitioning | Partitioned + Clustered Table | promote (best seed in file) | pruning = cost engineering; requirePartitionFilter as guardrail |
| bigquery-expiration | Scratch Table TTL | promote | lifecycle governance; cost curve with TTL on/off |
| secret-metadata | Secret Container | basic | config-vs-secret separation |
| secret-rotation | Rotate & Versioned Reads | promote | zero-downtime rotation; overlap window |
| secret-iam | Workload Access to One Secret | promote | blast-radius design; per-secret grants |
| iam-service-account | Keyless Workload Identity | basic | SA as authorization unit; no human keys |
| iam-custom-role | Read-Only Storage Role | promote | permission boundaries vs primitive roles |
| vpc-subnet | Custom CIDR Subnet | basic | IP plan as architecture (peering blocked by emulator — note) |
| vpc-regions | Global VPC, Two Regions | promote | regional isolation in one global network |
| vpc-firewall | Ingress vs Egress Rules | promote | default-deny both directions; anti-exfiltration |
| compute-lifecycle | Stop/Start Mock Instance | promote | infra state machines; readiness gates; zonal loss |
| storage-cache | Manifest vs Asset Cache | promote | cacheability as schema decision; herd defense |
| monitoring-gauge | Queue Depth Gauge | promote | saturation signal → autoscaling/alerts |
| monitoring-dimensions | Route-Dimension Counter | promote | label schema = incident sliceability; cardinality cost |
| scheduler-http | Local Health Check | basic | cron as reliability primitive; missed-tick alert |
| scheduler-pubsub | Scheduled Tick to Pub/Sub | promote | timers publish events; retry+DLQ |
| eventarc-filter | Filtered Trigger | promote | event-bus topology; routing as architecture |
| cloud-run-revision | First Revision | basic | immutable revisions enable canary (traffic split → arch-06) |
| cloud-sql-catalog | Postgres Instance + DB | basic | stateful core; region = blast radius |
| cloud-functions-metadata | Gen-2 Function Def | basic | function vs service shape decision |

---

## 7. roadmap.sh integration: verdict and schema

**Verdict (high confidence): do not copy, fork, iframe, or scrape. Regenerate original + link out + adopt the metadata schema.**

- LICENSE (github.com/kamranahmedse/developer-roadmap/blob/master/LICENSE, fetched 2026-11-27): *"You are allowed to use this material for personal use but are not allowed to use it for any other purpose including publishing the images, the project files or the content … You are allowed to share the links …"* — custom "View license", not MIT/CC.
- FAQ (roadmap.sh/about): redistribution — *"No."*
- Terms of Use (roadmap.sh/terms, 2025-03-27): personal non-commercial use only; no reproduce/modify/**derivative works**/public display; no scraping *"including to train artificial intelligence algorithms"*; roadmap.sh is a trademark of Insight Media Group, LLC.
- Linking out is explicitly permitted — use it as the deep-dive escape hatch on each roadmap node ("Visual map: roadmap.sh/backend").
- Forks are allowed only for contributing; running a forked copy as your product is prohibited publishing. No public content API exists (content ships inside the Astro build; roadmap editor is a private npm package).
- Kamran invites permission emails ("good chance that I will allow") — optional path for a narrow ask, but plan A must not depend on it.
- Regenerating original roadmaps is lawful: copyright protects expression (node wording, layout, curation), not the facts of a skill hierarchy. **Keep roadmap.sh content out of the AI roadmap generator's sources entirely** (ToS AI-training clause).
- Their technical shape (for inspiration only): YAML frontmatter + React-Flow-style nodes/edges JSON + per-node `content/{slug}@{nodeId}.md` with ≤8 typed resource links.

**Schema to adopt in `roles.ts`** (converged across Codecademy 105h paths, Coursera hours+experience, fCC 300h certs, Pluralsight Role IQ, Kaggle micro-courses, roadmap.sh role/skill split, CodeParadox tiers):

```ts
type RoleRoadmap = {
  id: string; title: string; tagline: string;
  axis: 'role' | 'skill';                       // two-axis taxonomy
  level: 'beginner' | 'intermediate' | 'advanced';
  whoFor: string[]; prerequisites: string[];
  totalHours: number; pace?: { months: number; hoursPerWeek: number };
  stages: { name: string; groups: { name: string; nodeIds: string[] }[] }[]; // Foundations→Advanced→Expert, per-group solved counters
  node: { id: string; label: string; kind: 'topic'|'subtopic'|'milestone';
          hours?: number; problemIds: string[]; labIds?: string[];
          quizIds?: string[]; projects?: { id: string; difficulty: string }[];
          resources: { type: 'official'|'article'|'course'|'video'|'book'|'external-roadmap';
                       title: string; url: string }[] };
  credential?: { name: string; kind: 'completion' | 'professional' };
  salaryHint?: string;                          // optional outcome data (Codecademy pattern)
};
```

Plus: add 2–3 absolute-beginner role roadmaps, a best-practices checklist family (API security, backend performance, code review — roadmap.sh's 5 best-practices maps), and per-node PDF/interactive-HTML download.

---

## 8. Five-track coverage check (the fragmentation brief)

| Track | Guides | Problems | Labs | Still thin (from research) |
|---|---|---|---|---|
| Software system design | 41 | 101+ | — | frontend/mobile track, pattern cross-index, design duels, multiple-valid-architecture problems, LLD/OOD depth |
| ML & AI system design | 22 | 65 | — | interactive MLOps loop (skew checker, drift widget, registry lifecycle, promotion simulator) — the survey's biggest whitespace |
| LLM & GenAI systems | 18 | 24 | — | context engineering drills, RAG pipeline lab, fine-tune calculator, gateway/routing chaos |
| Agentic AI | 14 | 53 | — | agent-loop simulator + trace drills (engine for everything else), MCP/A2A playgrounds, injection gauntlet, benchmark gauntlet, adversary lab |
| Cloud & platform engineering | 15 | 55 | 90 Tier-1 + 0 Tier-2 | Tier-2 architect labs (§6.4), cert ladders, incident command, WAFR mode, FinOps mode, org-governance and observability labs |

---

## 9. Suggested build sequence

1. **Labs wave (highest credibility per unit of work):** tier field + framing lines → per-step validators on ~20 labs → challenge mode + clue economy → first 5 canvas-first architect labs (GCP arch-1/2, Azure arch-1/3/4) → quest chains.
2. **Interview-mode wave (cheap, offline, deterministic):** heatstrip → curveball events → level-calibrated bands → hint ladder → problem-SRS → replay timeline.
3. **Agentic/LLM engine wave:** Agent Loop Simulator → trace drills → cost-per-task → Context Tetris → MCP playground → injection gauntlet. (The simulator unblocks 8 other features.)
4. **ML wave:** 7-phase rubric → skew checker → metric drill → drift widget → promotion simulator → feature-store widget.
5. **Platform wave:** quiz mode → glossary → pattern index → plan generator → cert ladders → roadmap schema migration (§7) → projects shelf → beginner roadmaps.
6. **Guardrails first (one-time, before any release):** scrub `draft.ts` credential fields; decide Pulumi (backfill vs hide); start the 89-lab Terraform verification debt (one `.tf` per provider); roadmap.sh link-out only.

---

## 10. Complete source directory (every site/app referenced)

### Direct competitors / system-design interview prep
ByteByteGo — bytebytego.com · Hello Interview — hellointerview.com · Codemia — codemia.io · DesignGurus — designgurus.io (+ grokking-system-design GitHub) · InterviewReady — interviewready.io · Exponent/Aced — tryexponent.com / aced.io · interviewing.io · Pramp / Aced Practice — pramp.com · NeetCode — neetcode.io · AlgoExpert/SystemsExpert — algoexpert.io · Educative Grokking Modern SDI — educative.io · LeetCode — leetcode.com · Tech Interview Handbook — techinterviewhandbook.org · Interview Query — interviewquery.com · DataLemur — datalemur.com · BugFree.ai · MeetAPro — meetapro.com · Preplaced — preplaced.in · GreatFrontEnd — greatfrontend.com · AlgoMonster — algo.monster · GeeksforGeeks — geeksforgeeks.org · Interview Cake — interviewcake.com · sysdesignprep.com · takeUforward — takeuforward.org · Jordan Has No Life (YouTube/@jordanhasnolife5163) · Arpit Bhayani Masterclass — arpitbhayani.me/masterclass · Gaurav Sen (YouTube/@gkcs) · System Design Primer — github.com/donnemartin/system-design-primer · karanpratapsingh/system-design — github.com · systemdesign.one · System Design Fight Club — systemdesignfightclub.com

### Reference URLs named in the brief
roadmap.sh — roadmap.sh/roadmaps (+ /system-design, /ai-tutor, /teams, /community, /projects, /about, /terms, GitHub kamranahmedse/developer-roadmap incl. LICENSE) · codeparadox.io — codeparadox.io/roadmaps

### ML / MLOps
Chip Huyen — huyenchip.com/ml-interviews-book, Designing ML Systems & AI Engineering (O'Reilly) · Stanford CS329S — stanford-cs329s.github.io · aman.ai/mlsysdes · Evidently AI — evidentlyai.com/ml-system-design + learn.evidentlyai.com · Made With ML — madewithml.com · DataTalksClub MLOps Zoomcamp + ML Zoomcamp — github.com/DataTalksClub · W&B courses — wandb.ai · Kaggle Learn — kaggle.com/learn · MLflow — mlflow.org · Kubeflow — kubeflow.org · SageMaker / Vertex AI / Azure ML docs · Feast — docs.feast.dev · Alex Xu & Ali Aminian "ML System Design Interview" — bytebytego.com

### LLM / GenAI / Agentic
DeepLearning.AI — deeplearning.ai/courses · Hugging Face courses — huggingface.co/learn (Agents, MCP) · LangChain Academy — academy.langchain.com · Anthropic — anthropic.com/research/building-effective-agents, academy.claude.com, anthropic.skilljar.com · OpenAI — openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents, openai.com/business/learn · Microsoft — github.com/microsoft/ai-agents-for-beginners (+ Generative-AI-for-Beginners) · Berkeley RDI MOOCs — rdi.berkeley.edu/llm-agents, /adv-llm-agents, /agentic-ai · 12-factor agents — github.com/humanlayer/12-factor-agents · Google ADK — adk.dev + github.com/google/adk-python · A2A — a2a-protocol.org · MCP — modelcontextprotocol.io · Codemia agentic track — codemia.io/agentic-ai · LangSmith / Langfuse / Braintrust / Arize Phoenix / W&B Weave / AgentOps / Helicone · OpenTelemetry GenAI — opentelemetry.io + github.com/open-telemetry/semantic-conventions-genai · vLLM · BentoML · Modal · Baseten · OpenRouter · LiteLLM · Portkey · LlamaIndex · Haystack · Mem0 · Letta · Zep · NeMo Guardrails · Guardrails AI · Lakera · E2B — e2b.dev · Daytona · GAIA / SWE-bench / τ-bench / AgentBench / WebArena

### Cloud labs & hands-on platforms
AWS Skill Builder — skillbuilder.aws + aws.amazon.com/training/digital/immersive-learning (Cloud Quest, Builder Labs, Jam — jam.aws.com, Lab Maker, SimuLearn, Card Clash, Microcredentials) · AWS Workshop Studio — catalog.us-east-1.prod.workshops.aws · re:Invent self-paced labs — reinvent.labs.awsevents.com · Microsoft Learn — learn.microsoft.com (sandboxes, Applied Skills, Cloud Skills Challenges) · Google Skills Boost / Google Skills — skills.google + support.google.com/qwiklabs (timer/credits/badges) · Cloud Hero · Google Cloud Arcade · Qwiklabs · A Cloud Guru / Pluralsight — pluralsight.com/product/skills/cloud-labs · KodeKloud — kodekloud.com (+ KodeKloud Engineer) · Killercoda — killercoda.com · LabEx — labex.io · Play with Docker / Play with Kubernetes — labs.play-with-docker.com · CodeCrafters — codecrafters.io · Boot.dev — boot.dev · Cloud Resume Challenge (Forrest Brazeal) · HashiCorp Learn — developer.hashicorp.com/terraform (sandbox via Instruqt) · Spacelift — spacelift.io/blog · env0 · FinOps Foundation — finops.org/framework

### Platform engineering / SRE / cloud architecture
CNCF — cncf.io/training (+ KCNA/CKA/CKS curricula on github.com/cncf/curriculum, Kubestronaut) · CNCF Landscape & Trail Map — github.com/cncf/trailmap · Kubernetes docs tutorials — kubernetes.io/docs/tutorials · platformengineering.org + PlatformCon · Backstage — backstage.io (Software Templates) · Port — port.io (Blueprints) · Humanitec reference architectures — github.com/humanitec-architecture · CNOE — cnoe.io (idpBuilder) · OpenGitOps — opengitops.dev · CNCF TAG App Delivery PEMM — tag-app-delivery.cncf.io · Google SRE — sre.google (books + SRE Fundamentals) · PagerDuty incident-response docs — docs.pagerduty.com · Jeli — jeli.io · Gremlin — gremlin.com · Principles of Chaos — principlesofchaos.org · AWS Well-Architected — aws.amazon.com/architecture/well-architected (+ Tool docs) · Azure Well-Architected — learn.microsoft.com/azure/architecture · Google Cloud Architecture Framework — docs.cloud.google.com/architecture · Cert exam guides: AWS SAA-C03 / SAP-C02 (docs.aws.amazon.com/aws-certification), AZ-305 (learn.microsoft.com), GCP Professional Cloud Architect (cloud.google.com/learn/certification), CKA/CKS curricula (github.com/cncf/curriculum), Terraform Associate 004 (developer.hashicorp.com) · AWS/GCP/Azure ML & architect learning paths (skillbuilder.aws, skills.google/paths/17, learn.microsoft.com DP-100)

### Career-path / roadmap platforms
Codecademy career paths · Coursera specializations · Pluralsight Role IQ · freeCodeCamp — freecodecamp.org/learn · LinkedIn Learning paths · Kaggle Learn tracks · edX programs · roadmap.sh alternatives (AlternativeTo listing: freeCodeCamp, The Odin Project, Learn Anything, Hyperskill)

### Architecture tooling (from prior analysis, still relevant)
IcePanel · Excalidraw · Eraser · Structurizr

---

## 11. Delegation reconciliation (post-run)

9 background children were dispatched; **9 settled, 9 usable, 0 failed, 0 stopped, 0 empty**. Every assigned scope was delivered by its child; no work was redone and no delegated scope is missing.

| Child scope | Deliverable | Coverage check |
|---|---|---|
| Interview-prep survey | `research/01-interview-prep.md` (53.9 KB) | 32 platforms (23 named + 9 found), 28 features, sources per claim |
| ML/MLOps survey | `research/02-ml-mlops.md` (30.6 KB) | 24 sources, 22 features |
| LLM/Agentic survey | `research/03-llm-agentic.md` (36.7 KB) | 21 searches + 8 fetches, 30 features, curriculum arcs |
| Cloud-lab survey | `research/04-cloud-labs.md` (33.5 KB) | 17 platforms, 22 patterns, 5 unverified items explicitly marked D |
| Platform/SRE survey | `research/05-platform-sre.md` (22.0 KB) | 21 features; cert weightings verified from official exam guides |
| roadmap.sh + licensing | `research/06-roadmaps.md` (29.8 KB) | Full feature inventory, license/ToS quotes, metadata schema, 4 gaps flagged |
| AWS lab audit | `research/labs-aws.md` (29.3 KB) | 29 catalog labs + `aws-s3-local` + `draft.ts`; Terraform resource census |
| Azure lab audit | `research/labs-azure.md` (29.1 KB) | 30/30 exercises tabled; IaC verification gap quantified |
| GCP lab audit | `research/labs-gcp.md` (38.5 KB) | 30/30 labs tabled; three-layer capability-gap analysis |

Scope note: the brief said "30 labs"; the audit reconciled this to **30 labs per provider = 90 total** (AWS 30 incl. `aws-s3-local`, Azure 30, GCP 30; `local-labs/index.test.ts` pins 90). All 90 are covered by the per-lab tables in §6.6 and the three audit files.

## 12. Evidence limits

- Local counts verified against the working tree on 2026-11-27; no build artifacts consulted. Lab tiers are analytical (no `tier` field exists in code).
- No lab was executed; Floci was not running during the audits. All 89 non-reference Terraform paths remain `unverified` by the repo's own declaration — the GCP auditor additionally found the emulator down (`127.0.0.1:4588` refused).
- Web claims come from public marketing/product pages fetched 2026-11-27 (plus a few official-doc fetches); prices are point-in-time snapshots (Oct–Nov 2026) and several render only in JS — marked per-file where secondhand.
- roadmap.sh licensing verdict quotes the LICENSE, FAQ and ToS directly; enforcement laxity elsewhere is noted as context, not permission.
- The 30 proposed architect labs and ~120 features are design proposals grounded in the cited patterns; simulator assertions are not yet implemented.
- Research-agent detail files with full citations: `research/01-interview-prep.md`, `02-ml-mlops.md`, `03-llm-agentic.md`, `04-cloud-labs.md`, `05-platform-sre.md`, `06-roadmaps.md`, `labs-aws.md`, `labs-azure.md`, `labs-gcp.md`.
