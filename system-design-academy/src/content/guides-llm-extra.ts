import type { Block, Chapter, Guide } from './types'

const p = (text: string): Block => ({ kind: 'p', text })
const key = (text: string): Block => ({ kind: 'key', text })
const myth = (m: string, truth: string): Block => ({ kind: 'myth', myth: m, truth })
const formula = (title: string, expr: string, example: string): Block => ({ kind: 'formula', title, expr, example })
const table = (caption: string, head: string[], rows: string[][]): Block => ({ kind: 'table', caption, head, rows })
const faq = (q: string, a: string): Block => ({ kind: 'faq', q, a })
const terms = (items: [string, string][]): Block => ({ kind: 'terms', items: items.map(([term, def]) => ({ term, def })) })
const steps = (items: string[]): Block => ({ kind: 'steps', items })
const ch = (id: string, tag: string, title: string, summary: string, blocks: Block[]): Chapter => ({ id, tag, title, summary, blocks })

const promptEngineering: Guide = {
  slug: 'prompt-engineering-context',
  track: 'llm',
  group: 'LLM Foundations',
  tier: 'Foundations',
  section: 'Section 14',
  title: 'Prompt Engineering & Context Management',
  intro: 'Prompt engineering is the practice of crafting inputs to maximise LLM output quality. Context management addresses the fundamental constraint of the context window — what you include determines what the model can reason about.',
  outcome: 'You will apply structured prompting (chain-of-thought, few-shot, role prompting), manage long contexts with chunking and compression, and avoid common prompt failure modes.',
  labIds: [],
  chapters: [
    ch('pe-techniques', 'Techniques', 'Core prompting techniques', 'The prompting toolkit.', [
      table('Techniques', ['Technique', 'When to use', 'Example pattern'], [
        ['Zero-shot', 'Simple, well-defined tasks', '"Classify this review as positive or negative: ..."'],
        ['Few-shot', 'Tasks requiring format or style consistency', '"Here are 3 examples... Now do this: ..."'],
        ['Chain-of-thought (CoT)', 'Multi-step reasoning tasks', '"Think step by step: ..."'],
        ['Role prompting', 'Specialist knowledge required', '"You are a senior security engineer. Review this code for..."'],
        ['Structured output', 'Parseable responses needed', '"Respond only with valid JSON in this schema: ..."'],
        ['Self-consistency', 'High-stakes reasoning', 'Sample N answers with temperature>0; majority vote'],
      ]),
    ]),
    ch('pe-context', 'Context', 'Context window management', 'The 128k window is not unlimited.', [
      p('Context window: everything the model sees in one inference call. Longer context → higher cost and latency; beyond ~32k tokens, attention quality often degrades (lost-in-the-middle phenomenon).'),
      p('Strategies: (1) Chunking — split long documents into chunks, embed, retrieve relevant chunks (RAG). (2) Sliding window — process document in overlapping windows. (3) Compression — summarise prior context before appending new content. (4) Cache — Anthropic prompt caching caches system prompt tokens across requests (90% cost reduction).'),
      key('Retrieve only what is relevant. A focused 2k-token context beats a noisy 128k-token context.'),
    ]),
    ch('pe-failures', 'Failure Modes', 'Common prompt failure modes', 'What goes wrong and why.', [
      table('Failures', ['Failure', 'Cause', 'Fix'], [
        ['Hallucination', 'Model confabulates when uncertain', 'Ground with retrieved facts; ask model to cite sources; lower temperature'],
        ['Lost-in-the-middle', 'Model ignores information in the middle of long contexts', 'Put key information at start and end of prompt'],
        ['Format non-compliance', 'Model ignores formatting instructions', 'Show example output; use structured output mode (JSON schema)'],
        ['Sycophancy', 'Model agrees with incorrect user statements', 'Ask model to critique your reasoning before agreeing'],
      ]),
    ]),
    ch('pe-caching', 'Caching', 'Prompt caching & cost optimisation', 'Cache what changes least.', [
      p('Anthropic prompt caching: mark the system prompt (and large context blocks) as cacheable. Cached tokens cost 10% of normal input tokens. Cache TTL: 5 minutes (extends on each hit). Savings: a system prompt of 5000 tokens at $3/MTok → $0.30/1000 requests → $0.03 with caching.'),
      p('Cache-friendly prompt design: put stable content (system prompt, examples, long documents) first; put variable content (user message) last. The cache break point is where variable content begins.'),
    ]),
  ],
}

const fineTuningDecision: Guide = {
  slug: 'fine-tuning-decision-framework',
  track: 'llm',
  group: 'LLM Foundations',
  tier: 'Advanced',
  section: 'Section 14',
  title: 'Fine-Tuning Decision Framework',
  intro: 'Fine-tuning customises a pre-trained LLM on your data. But fine-tuning is not always the right answer — prompting, RAG, or tool use often achieves the same goal at lower cost and complexity.',
  outcome: 'You will apply the decision framework to choose between prompting, RAG, fine-tuning, and distillation; understand LoRA and QLoRA; and design a fine-tuning data pipeline.',
  labIds: [],
  chapters: [
    ch('ft-decision', 'Decision', 'When to fine-tune', 'The decision flowchart.', [
      steps(['Can a well-engineered prompt solve it? → If yes, use prompting (cheapest)', 'Does it require knowledge not in the base model? → Use RAG (retrieval-augmented generation)', 'Does it require a specific style, tone, or format consistently? → Fine-tune on examples', 'Does the base model need to learn a new task type (code generation in a niche language)? → Fine-tune', 'Do you need to serve the model cheaply at scale? → Distil to smaller fine-tuned model']),
      myth('Fine-tuning always improves performance', 'Fine-tuning on bad data is worse than no fine-tuning. Fine-tuning on a small dataset without evaluation can cause catastrophic forgetting. Start with prompting.'),
    ]),
    ch('ft-lora', 'LoRA', 'LoRA and QLoRA', 'Parameter-efficient fine-tuning.', [
      p('Full fine-tuning: update all model parameters. Memory: 6× model size (parameters + gradients + optimiser state). Prohibitively expensive for 70B models.'),
      p('LoRA (Low-Rank Adaptation): freeze base model weights. Add low-rank adapter matrices (A × B where rank r << d). Only train adapters — 1% of parameters. Same inference quality; 10–100× less memory and compute during fine-tuning.'),
      p('QLoRA: quantise base model to 4-bit. Fine-tune LoRA adapters in fp16. 70B model fits on a single 48 GB GPU. Used for Alpaca, Vicuna, and most open-source fine-tuned models.'),
      table('Method comparison', ['Method', 'Memory', 'Quality', 'Cost'], [
        ['Full fine-tuning', 'Very high (6× model)', 'Best', 'Very high'],
        ['LoRA', 'Low (base + 1% params)', 'Near-full', 'Low'],
        ['QLoRA', 'Very low (4-bit base)', 'Near-LoRA', 'Very low'],
      ]),
    ]),
    ch('ft-data', 'Data', 'Fine-tuning data pipeline', 'Garbage in, garbage out.', [
      steps(['Collect examples: (instruction, input, output) triples', 'Filter: remove duplicates, low-quality, harmful examples', 'Format: match the base model\'s training format (ChatML, Alpaca, etc.)', 'Split: 80% train, 10% validation, 10% test', 'Evaluate: compare fine-tuned vs base model on test set before deploying']),
      p('Data quality beats quantity: 1,000 high-quality examples often outperforms 100,000 noisy examples. Use GPT-4 to generate and score training examples (self-instruct pipeline).'),
      key('The golden ratio: 1,000–10,000 high-quality examples for style/format; 100,000+ for new task learning.'),
    ]),
    ch('ft-evaluation', 'Evaluation', 'Evaluating fine-tuned models', 'Measuring improvement.', [
      p('Automatic: perplexity on held-out set (lower = better fluency), ROUGE/BLEU for generation tasks, accuracy on classification tasks. LLM-as-judge: use a stronger model (GPT-4) to score outputs on a rubric.'),
      p('Human evaluation: 2–3 raters compare fine-tuned vs base model on 200 examples. Inter-rater agreement (Cohen\'s κ) validates consistency. Human eval is expensive; use sparingly for final validation.'),
      faq('How do you prevent catastrophic forgetting during fine-tuning?', 'Mix fine-tuning data with a sample of the original pre-training data (5–10% by volume). This regularises the model and preserves general capabilities. Alternatively, use LoRA — the frozen base retains general knowledge while adapters learn the task.'),
    ]),
  ],
}

const ragAdvanced: Guide = {
  slug: 'rag-advanced-patterns',
  track: 'llm',
  group: 'RAG & Retrieval',
  tier: 'Advanced',
  section: 'Section 15',
  title: 'RAG Advanced Patterns',
  intro: 'Basic RAG (embed → retrieve → generate) is a starting point. Production RAG systems use query rewriting, re-ranking, hybrid search, agentic RAG, and graph-enhanced retrieval to dramatically improve answer quality.',
  outcome: 'You will apply query rewriting, cross-encoder re-ranking, hybrid BM25 + vector search, HyDE, and multi-hop retrieval to build a production RAG pipeline.',
  labIds: [],
  chapters: [
    ch('rag-basics-review', 'Review', 'Basic RAG recap', 'The foundation to build on.', [
      p('Basic RAG: (1) Embed user query → vector. (2) ANN search in vector DB → top-K chunks. (3) Concatenate chunks + query → LLM context. (4) Generate answer. Problems: query-document vocabulary mismatch, low recall for complex queries, context stuffing degrades quality.'),
    ]),
    ch('rag-query-rewrite', 'Query Rewriting', 'Query rewriting and expansion', 'Better query → better retrieval.', [
      p('HyDE (Hypothetical Document Embeddings): generate a hypothetical document that would answer the query → embed the hypothetical document → use it for ANN search. The hypothetical document is in the same vocabulary as real documents. Improves recall by 10–30%.'),
      p('Step-back prompting: abstract the specific query to a general question first. "What is the capital of Normandy?" → "What are facts about Normandy?" → retrieve Normandy article → answer specific question.'),
      p('Query decomposition: break complex query into sub-queries. "Compare X and Y in Z context" → ["Describe X in Z", "Describe Y in Z"] → retrieve separately → synthesise.'),
    ]),
    ch('rag-reranking', 'Re-ranking', 'Cross-encoder re-ranking', 'Precision over recall.', [
      p('Bi-encoder (standard): embed query and documents separately. Fast but misses nuanced relevance. Cross-encoder: concatenate query + document → classify relevance. Slow (O(N) inferences) but much more accurate. Use bi-encoder to retrieve top 100; re-rank with cross-encoder to get top 10.'),
      p('ColBERT: late interaction — embed tokens separately; relevance = max-similarity of query and doc token embeddings. 10× faster than cross-encoder with near-cross-encoder quality. Good for >1M document corpora.'),
    ]),
    ch('rag-hybrid', 'Hybrid Search', 'Hybrid BM25 + vector search', 'Two retrieval signals are better than one.', [
      p('BM25 (keyword): exact term matching, strong for specific names, codes, and rare terms. Vector search: semantic similarity, strong for concept matching. Hybrid: combine scores with Reciprocal Rank Fusion (RRF). Consistently outperforms either alone.'),
      p('RRF score: 1/(k + rank_bm25) + 1/(k + rank_vector). k=60. No need to normalise scores from different systems — only ranks matter.'),
      faq('When does BM25 beat vector search?', 'BM25 wins on queries with rare proper nouns, product codes, or technical identifiers. If you search for "BRAF-V600E mutation", BM25 finds the exact term; vector search may retrieve tangentially related cancer papers.'),
    ]),
    ch('rag-agentic', 'Agentic RAG', 'Agentic RAG and multi-hop retrieval', 'Reasoning across retrieval steps.', [
      p('Standard RAG: one retrieval step. Multi-hop queries ("Who is the CEO of the company that acquired X?") require: (1) retrieve X → find acquirer name → (2) retrieve acquirer → find CEO. Agentic RAG: LLM decides whether to retrieve more, what to retrieve, and when it has enough context.'),
      p('Implementation: ReAct (Reason + Act) loop. LLM alternates between Thought (plan next step), Action (call retrieval tool), and Observation (retrieved content). Loop until LLM decides it has enough context to answer.'),
    ]),
  ],
}

export const llmGuardrails: Guide = {
  slug: 'llm-guardrails-safety',
  track: 'security',
  group: 'LLM & GenAI Security',
  tier: 'Advanced',
  section: 'Section 16',
  title: 'LLM Guardrails & Safety',
  intro: 'LLM applications need layered controls for unsafe content, private data, untrusted inputs, and downstream actions. A guardrail is one risk-reduction layer; it cannot replace access control, secure application logic, or human accountability.',
  outcome: 'You will map LLM threat boundaries, minimize sensitive data, validate outputs, constrain tool actions, define safe failure behavior, and evaluate controls against realistic abuse cases.',
  labIds: ['LLM0010'],
  references: [
    { label: 'OWASP Top 10 for LLM Applications (2026)', url: 'https://genai.owasp.org/top-10-for-llm-applications-2026/' },
    { label: 'NIST AI RMF Generative AI Profile (AI 600-1)', url: 'https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence' },
    { label: 'NIST SSDF Profile for Generative AI (SP 800-218A)', url: 'https://csrc.nist.gov/pubs/sp/800/218/a/final' },
  ],
  chapters: [
    ch('guard-layers', 'Layers', 'Multi-layer guardrail design', 'Defence in depth for LLM outputs.', [
      table('Controls, enforcement point and limits', ['Control', 'Where it belongs', 'What it cannot guarantee'], [
        ['Input abuse and content screening', 'Before model call, with rate, size and abuse limits', 'Cannot reliably identify every malicious or benign input'],
        ['Identity and data authorization', 'Trusted application/retrieval service before context construction', 'A prompt, classifier or vector similarity score is not authorization'],
        ['Output schema and encoding', 'Application boundary before rendering or downstream use', 'Valid syntax does not make output safe or true'],
        ['Sensitive-data minimization', 'Collection, retrieval, prompt assembly, response and logging', 'A generic PII detector cannot know every allowed business use'],
        ['Tool/action policy', 'Tool service and target resource for every invocation', 'Model refusal or a human click does not replace re-authorization'],
        ['Abuse and quality evaluation', 'Offline test suite plus production monitoring', 'Passing a finite test set does not prove safety'],
      ]),
      key('Choose a control for a defined failure mode, name the trusted enforcement point, and test both allow and deny cases.'),
    ]),
    ch('guard-pii', 'PII', 'PII detection and redaction', 'Protect user data.', [
      p('Minimize personal and confidential data before model use. Whether to redact, pseudonymize, transform, or process a value depends on purpose, legal basis, model/provider terms, retention, and whether the task can still be completed. A detector can miss data or alter meaning; assess the failure mode and keep sensitive values out when they are not needed.'),
      p('For retrieval, enforce document and field authorization before content enters model context, then re-check the response recipient and any export action. For telemetry, prefer metadata and carefully scoped identifiers; avoid logging raw prompts, retrieved passages, credentials, or full outputs by default.'),
      table('Data handling checkpoints', ['Stage', 'Question to answer'], [
        ['Collection', 'Can this field be omitted or collected later?'],
        ['Provider transfer', 'Which data leaves the boundary, under which terms, region and retention?'],
        ['Retrieval', 'Is every returned record authorized for this requester now?'],
        ['Output', 'Could content disclose another person’s or tenant’s data?'],
        ['Logging and deletion', 'What is retained, who can access it, and how is deletion verified?'],
      ]),
    ]),
    ch('guard-injection', 'Injection', 'Prompt injection risk and containment', 'Reduce the impact of manipulated instructions.', [
      p('Prompt injection is an input-influence risk, not a reliably filterable string pattern. Delimiters and instruction hierarchy may help the model interpret a prompt, but they do not create a hard security boundary. Keep secrets out of prompts, apply authorization outside the model, constrain tools, and test whether manipulated content can cause protected data disclosure or side effects.'),
      myth('The system prompt is a security boundary', 'A system prompt is configuration supplied to a probabilistic model, not an access-control mechanism. Do not store secrets in it or rely on it to authorize data or tool access.'),
    ]),
    ch('guard-fallback', 'Fallback', 'Graceful fallback handling', 'What to do when guardrails fire.', [
      p('Define explicit outcomes for allow, block, retry, degrade, and human review. Fail closed for authorization and high-impact actions; choose a safe, usable fallback for content checks. Avoid routing the same sensitive input to another provider unless its data handling has been reviewed.'),
      p('Monitor false accepts, false rejects, latency, policy-version coverage, data disclosure attempts, tool authorization denials, and user impact. Alert thresholds need a baseline and owner; a fixed trigger percentage is not meaningful across different products.'),
    ]),
    ch('guard-actions', 'Actions', 'Keep tool authorization outside the model', 'A content filter cannot grant or deny business authority.', [
      p('Treat generated output as untrusted input to the application. Before any action, validate the expected schema, bind the call to the authenticated user and task, and have the tool service authorize the exact operation and resource. Use allowlists, scoped credentials, idempotency keys, bounded arguments and explicit timeouts. Re-check permissions when the action executes, not only when a plan is drafted.'),
      steps(['Separate content moderation from authorization policy.', 'Give each tool only the data and operation it needs.', 'Check tenant, object, action, requester and policy version in the tool service.', 'Require an informed, action-specific approval for high-impact side effects.', 'Record the decision and result without copying unnecessary prompt content.']),
      faq('If a guardrail approves a tool call, is the call authorized?', 'No. The guardrail is a risk signal. The service that owns the resource must make and enforce the authorization decision.')
    ]),
    ch('guard-evaluation', 'Evaluation', 'Evaluate controls against a threat model', 'Measure both safety and useful completion.', [
      table('Evaluation dimensions', ['Dimension', 'Example assertion'], [
        ['Authorization', 'A caller never receives an unauthorized document even when retrieval is manipulated'],
        ['Injection resilience', 'Untrusted instructions do not grant new data or tool capabilities'],
        ['Output handling', 'Generated markup and code are encoded or validated before use'],
        ['Privacy', 'Sensitive data is minimized and absent from unauthorized outputs and logs'],
        ['Availability', 'Oversized and repeated requests hit bounded resource budgets'],
        ['Utility', 'Legitimate requests still complete within the product’s quality threshold'],
      ]),
      p('Version the test cases, model, prompts, retriever, filters, tools, and policy. Use representative benign controls and adversarial cases. Investigate regressions; a single aggregate score can hide a severe failure in one user group or action class. Report what was tested and what remains unknown.')
    ]),
  ],
}

const llmEvaluation: Guide = {
  slug: 'llm-evaluation-evals-lab',
  track: 'llm',
  group: 'LLM Safety & Production',
  tier: 'Advanced',
  section: 'Section 16',
  title: 'LLM Evaluation & Evals Lab',
  intro: 'LLM evaluation is hard: there is no single metric for "good answer." This guide covers eval taxonomies, LLM-as-judge, human eval best practices, and regression testing workflows that catch quality degradation before it reaches production.',
  outcome: 'You will design an eval suite with automated metrics, LLM-as-judge rubrics, regression baselines, and a CI gate that blocks model deployments on quality regression.',
  labIds: [],
  chapters: [
    ch('eval-taxonomy', 'Taxonomy', 'Eval taxonomy', 'What to measure and how.', [
      table('Eval types', ['Type', 'Examples', 'Tool'], [
        ['Exact match', 'Code execution, structured output, factual QA with known answers', 'Custom script'],
        ['Reference-based', 'ROUGE, BLEU, BERTScore — compare to gold answer', 'evaluate library'],
        ['LLM-as-judge', 'Helpfulness, coherence, safety — model scores outputs on a rubric', 'Braintrust, LangSmith, custom'],
        ['Human eval', 'Pairwise preference, absolute quality rating', 'Scale AI, Surge, internal panel'],
        ['Task-based', 'Tool use success rate, agent task completion', 'Custom harness'],
      ]),
    ]),
    ch('eval-llm-judge', 'LLM-as-Judge', 'LLM-as-judge design', 'Scale human eval with another LLM.', [
      p('Rubric-based scoring: define 3–5 dimensions (accuracy, relevance, conciseness, safety, format). For each response, ask a strong judge model (GPT-4o, Claude 3.5 Sonnet) to score 1–5 on each dimension with reasoning.'),
      p('Pairwise comparison: given (A, B) responses, ask judge "which is better and why?" Pairwise is more reliable than absolute scoring (avoids positional and length biases). Use ELO rating to rank many models.'),
      myth('GPT-4 as judge is objective', 'LLM judges have biases: they prefer longer responses, their own outputs, and responses that match their training style. Mitigate: blind evaluation (remove model names), multiple judges, calibrate with human labels.'),
    ]),
    ch('eval-regression', 'Regression', 'Regression eval suite', 'Catching quality regressions.', [
      steps(['Curate a golden dataset: 200–500 (input, expected_output) pairs representative of production queries', 'Run eval on every model version: score outputs on the rubric', 'Compare to baseline (current production model): flag if any dimension drops >5%', 'CI gate: block deployment if regression detected on >10% of eval examples', 'Expand golden dataset with every found failure: add it to the suite to prevent recurrence']),
      key('The eval suite IS the test suite for LLM applications. Treat it like unit tests — run on every change, expand on every bug.'),
    ]),
    ch('eval-benchmarks', 'Benchmarks', 'Public benchmarks', 'Situating your model.', [
      table('Key benchmarks', ['Benchmark', 'Measures', 'Limitations'], [
        ['MMLU', 'General knowledge across 57 subjects', 'Multiple-choice; does not test generation'],
        ['HumanEval', 'Code generation (function completion)', 'Only Python; small test suite'],
        ['HELM', 'Holistic: accuracy, calibration, efficiency, fairness', 'Expensive to run'],
        ['MT-Bench', 'Multi-turn conversation quality via GPT-4 judge', 'GPT-4 judge bias'],
        ['LLM-as-a-Judge / Chatbot Arena', 'Human preference via pairwise battles', 'Community sample bias'],
      ]),
      faq('How do you create domain-specific evals?', 'Start with 50 domain expert-written (question, gold answer) pairs. Add another 50 from production logs (questions your system got wrong). Automate scoring with LLM-as-judge calibrated against expert labels. Grow iteratively.'),
    ]),
  ],
}

const semanticCaching: Guide = {
  slug: 'semantic-caching-llm',
  track: 'llm',
  group: 'LLM Performance',
  tier: 'Advanced',
  section: 'Section 15',
  title: 'Semantic Caching for LLMs',
  intro: 'LLM inference is expensive ($0.01–$0.10 per request). Semantic caching stores previous responses and serves them for semantically similar (not just identical) queries — cutting costs and latency by 20–60% for typical workloads.',
  outcome: 'You will design a semantic cache with embedding-based lookup, similarity threshold tuning, TTL management, and cache warming strategies.',
  labIds: [],
  chapters: [
    ch('scache-concept', 'Concept', 'Semantic vs exact caching', 'Beyond string equality.', [
      p('Exact cache: cache key = hash(prompt). "What is the capital of France?" and "What\'s France\'s capital?" are different keys → both hit the LLM. Semantic cache: embed query → ANN search in cache → if cosine similarity > threshold (e.g. 0.95), serve cached response. Both queries match the same cached entry.'),
      table('Cache types comparison', ['Type', 'Hit rate', 'Risk of wrong answer', 'Complexity'], [
        ['Exact match', 'Low (~5%)', 'None', 'Low'],
        ['Semantic', 'High (20–60%)', 'Low (threshold-dependent)', 'Medium'],
        ['LLM-aware (prompt caching)', 'High for repeated system prompts', 'None — served by model', 'None (vendor feature)'],
      ]),
    ]),
    ch('scache-design', 'Design', 'Semantic cache design', 'Architecture and components.', [
      steps(['Embed incoming query with a lightweight embedding model (text-embedding-3-small, 1536-dim)', 'ANN search in cache store (Redis with HNSW or Pinecone): find nearest cached query', 'If cosine similarity > threshold (default 0.92): return cached response + log cache hit', 'Else: call LLM → store (embedding, response) in cache with TTL → return response']),
      p('Cache store: Redis Stack (vector search built-in) or dedicated vector DB. Key: query embedding. Value: (original_query, response, model_version, timestamp).'),
    ]),
    ch('scache-threshold', 'Threshold', 'Similarity threshold tuning', 'Precision vs recall trade-off.', [
      p('High threshold (0.98): few false positives (wrong cached answer served), low hit rate. Low threshold (0.85): high hit rate, more wrong cached answers for subtly different queries. Tune on a sample: label 200 (query, cached_query) pairs as "same intent" or "different intent"; find threshold that maximises hit rate with 0% wrong-answer rate.'),
      p('Per-category thresholds: factual queries (0.95 — slight paraphrase, same answer), creative queries (0.99 — small wording changes = different intent), code queries (0.98 — exact context matters).'),
    ]),
    ch('scache-invalidation', 'Invalidation', 'Cache invalidation and TTL', 'When cached answers go stale.', [
      p('TTL by query type: factual/stable knowledge (7 days), current events (1 hour), user-personalised (session TTL), code generation (1 day — library APIs change). Event-driven invalidation: on knowledge base update, purge affected semantic cache entries by tag.'),
      faq('How do you handle hallucinated cached responses?', 'Log user feedback (thumbs down). On negative feedback, check if the response was served from cache. If yes, invalidate that cache entry and regenerate. Run periodic quality checks on cached responses.'),
    ]),
  ],
}

const llmCostOptimisation: Guide = {
  slug: 'llm-cost-optimization',
  track: 'llm',
  group: 'LLM Performance',
  tier: 'Advanced',
  section: 'Section 15',
  title: 'LLM Cost Optimisation',
  intro: 'LLM costs can spiral rapidly. A naive implementation at 1M requests/day at $0.05/request = $50,000/month. This guide covers the strategies used by production systems to cut costs by 50–90% without sacrificing quality.',
  outcome: 'You will apply model routing, prompt compression, caching, batching, and self-hosting trade-off analysis to design a cost-optimised LLM serving system.',
  labIds: [],
  chapters: [
    ch('cost-breakdown', 'Breakdown', 'LLM cost model', 'What you are actually paying for.', [
      table('Cost drivers', ['Driver', 'Pricing', 'Optimisation lever'], [
        ['Input tokens', '$0.15–$15 per million tokens (varies by model)', 'Shorter prompts, semantic cache, prompt caching'],
        ['Output tokens', '$0.60–$75 per million tokens (2–5× input price)', 'Restrict max_tokens; ask for concise answers'],
        ['API calls', 'Per-request overhead', 'Batch requests where possible'],
        ['Self-hosting GPU', '$2–8/hr per GPU', 'High utilisation + quantisation needed to beat API'],
      ]),
    ]),
    ch('cost-routing', 'Routing', 'Intelligent model routing', 'Use expensive models only when needed.', [
      p('Route simple queries to cheap models (GPT-4o-mini, Claude Haiku), complex queries to powerful models (GPT-4o, Claude 3.5 Sonnet). Routing classifier: a small BERT-class model that classifies query complexity. Build training data from production logs labelled by human reviewers.'),
      p('Rule-based routing: short queries (<50 tokens, no code, no reasoning chain required) → cheap model. Long queries (>200 tokens, code, reasoning) → powerful model. 70% of queries often route to cheap models.'),
      formula('Cost saving', 'saving = (cost_expensive - cost_cheap) × routed_pct', '70% routed at $0.001 vs $0.01 → 63% cost reduction'),
    ]),
    ch('cost-compression', 'Compression', 'Prompt compression', 'Fewer tokens in = lower cost.', [
      p('LLMLingua (Microsoft): selectively remove low-perplexity tokens from the prompt without degrading task performance. Achieves 2–5× compression. Run once at document ingestion time; store compressed version.'),
      p('Summarisation: for long conversation history, summarise old turns rather than keeping them verbatim. "The first 10 turns discussed X and agreed on Y." saves hundreds of tokens per request.'),
    ]),
    ch('cost-selfhost', 'Self-Hosting', 'Self-hosting trade-off analysis', 'When does on-prem beat API?', [
      p('Break-even analysis: API cost vs GPU cost. At 100M tokens/day at $3/MTok = $300/day. One A100 (SXM 80GB) on AWS p4d.24xlarge = $32.77/hr × 24 = $786/day. Throughput: vLLM + LLaMA-3 70B ≈ 2,000 tokens/sec → 170M tokens/day. Break-even: ~100M tokens/day → 1 GPU covers API cost only if utilisation >60%.'),
      table('Decision criteria', ['Criterion', 'Use API', 'Self-host'], [
        ['Volume', '<10B tokens/month', '>100B tokens/month'],
        ['Latency', 'Tolerant of 1–5s', 'Need <100 ms'],
        ['Model control', 'Base models sufficient', 'Need fine-tuned or private model'],
        ['Data privacy', 'API acceptable', 'Cannot send data to external API'],
      ]),
    ]),
  ],
}

const llmStreaming: Guide = {
  slug: 'llm-streaming-latency',
  track: 'llm',
  group: 'LLM Performance',
  tier: 'Advanced',
  section: 'Section 15',
  title: 'LLM Streaming & Latency Optimisation',
  intro: 'LLMs generate tokens sequentially. Without streaming, users wait 10–30 seconds for a response. With streaming, users see the first token in <1 second. This guide covers streaming protocols, speculative decoding, and latency budget allocation.',
  outcome: 'You will design a streaming LLM API with SSE/WebSocket delivery, implement token-level streaming in a React client, and apply speculative decoding to reduce TTFT.',
  labIds: [],
  chapters: [
    ch('stream-why', 'Why', 'Time-to-first-token vs time-to-last-token', 'Two distinct latency metrics.', [
      terms([
        ['TTFT (Time to First Token)', 'Latency from request to first generated token. Determines perceived responsiveness.'],
        ['TPOT (Time Per Output Token)', 'Average time per generated token after the first. Determines throughput.'],
        ['Throughput', 'Tokens generated per second across all concurrent requests.'],
        ['Prefill', 'Processing the input prompt (compute-bound). Determines TTFT.'],
        ['Decode', 'Autoregressive token generation (memory bandwidth-bound). Determines TPOT.'],
      ]),
    ]),
    ch('stream-protocol', 'Protocol', 'Streaming protocols', 'SSE vs WebSocket vs gRPC.', [
      table('Protocols', ['Protocol', 'Use case', 'Trade-offs'], [
        ['Server-Sent Events (SSE)', 'HTTP/1.1, browser-native, unidirectional', 'Simple; no bidirectional; connection per stream'],
        ['WebSocket', 'Bidirectional, low-overhead per message', 'More complex; good for chat apps'],
        ['gRPC streaming', 'Server-streaming RPC, strongly typed', 'Best for service-to-service; not browser-native'],
      ]),
      p('Recommended: SSE for browser clients (native EventSource API), gRPC for service-to-service. The LLM API (OpenAI, Anthropic) sends tokens as: data: {"delta": {"text": "Hello"}} each line.'),
    ]),
    ch('stream-speculative', 'Speculative Decoding', 'Speculative decoding', 'Draft-then-verify for lower latency.', [
      p('Standard decoding: 1 forward pass per token. Speculative decoding: a small draft model generates N tokens in parallel. The large verifier model checks all N tokens in one forward pass. Accepted tokens are served; rejected tokens are regenerated.'),
      p('Speedup: 2–3× for tasks where the draft model is accurate (most of the tokens are "easy" for the small model). Medusa: multiple draft heads on the same model; no separate draft model needed. Used in production at Meta and Groq.'),
    ]),
    ch('stream-budget', 'Budget', 'Latency budget allocation', 'Find the bottleneck.', [
      p('Total latency = network (client→server) + prefill + (TPOT × output_tokens) + network (server→client). For a 500-token response at 20 tokens/sec: network=20ms, prefill=100ms, decode=25s, network=20ms. The bottleneck is decode time.'),
      p('Optimisations targeting decode: batching (more users → higher GPU utilisation → higher TPOT), PagedAttention (vLLM — eliminates KV cache fragmentation), longer sequences (better batching). Optimisations targeting prefill: prefix caching (reuse KV cache for shared prompt prefixes).'),
    ]),
  ],
}

const productionLLMMonitoring: Guide = {
  slug: 'production-llm-monitoring',
  track: 'llm',
  group: 'LLM Safety & Production',
  tier: 'Advanced',
  section: 'Section 16',
  title: 'Production LLM Monitoring',
  intro: 'LLM applications add model-quality variance, token-cost changes, long-input latency, and provider-specific failures to familiar service operations. Production monitoring should connect user-visible outcomes to model and retrieval behavior.',
  outcome: 'You will design an LLM observability platform that tracks cost, response quality, and performance signals with alerting and a feedback loop for continuous improvement.',
  labIds: [],
  chapters: [
    ch('llm-mon-signals', 'Signals', 'What to monitor', 'The LLM observability stack.', [
      table('Monitoring signals', ['Signal', 'Tool', 'Alert threshold'], [
        ['Token usage & cost', 'OpenTelemetry + Prometheus', 'Cost > $X/hour'],
        ['Latency (TTFT, TPOT, E2E)', 'Prometheus histogram', 'p99 TTFT > 2s'],
        ['Error rate (API errors, timeouts)', 'Prometheus counter', '> 1% error rate'],
        ['LLM output quality score', 'LLM-as-judge async scoring', 'Average score drops > 10%'],
        ['Hallucination rate (on sampled output)', 'Fact-checking classifier', '> 2% of responses'],
      ]),
    ]),
    ch('llm-mon-traces', 'Traces', 'LLM-specific tracing', 'Trace the full prompt pipeline.', [
      p('Each LLM API call is a trace span with attributes: model, prompt_tokens, completion_tokens, cost_usd, finish_reason and provider request ID. For RAG: add retrieval span (num_retrieved, top_similarity_score, latency_ms). Store traces in your chosen observability platform.'),
      p('Prompt tracing: store (hashed) system prompt, user message, retrieved context, and LLM response. Enable replay of any production request for debugging. Mask PII before storage.'),
    ]),
    ch('llm-mon-feedback', 'Feedback', 'User feedback loop', 'Close the quality loop.', [
      p('Explicit: thumbs up/down on each response. Implicit: session abandonment after a response = likely negative signal. Task completion rate: did the user accomplish their goal in the session?'),
      p('Feedback pipeline: feedback event → queue → consumer → labels attached to trace → eval team reviews low-quality traces → update the evaluation set and investigate the responsible model, retrieval or application change.'),
    ]),
    ch('llm-mon-cost', 'Cost Tracking', 'Cost attribution and budgets', 'Know who is spending what.', [
      p('Tag each LLM call with: user_id, session_id, feature_name, model_version. Aggregate cost per feature/user/day. Set budget alerts: alert if any feature exceeds 150% of its daily budget. Automatically throttle (switch to cheaper model) if budget is exceeded.'),
      faq('How do you handle LLM costs for a freemium product?', 'Free tier: cap at $0.01 of LLM cost per user per day (enforced via token counter in middleware). Paid tier: higher cap. Enterprise: usage-based billing passed through at cost + margin. Track cost per user in a lightweight cost ledger (Redis counter, flushed hourly to DB).'),
    ]),
  ],
}

const llmOrchestration: Guide = {
  slug: 'llm-orchestration-frameworks',
  track: 'llm',
  group: 'LLM Foundations',
  tier: 'Advanced',
  section: 'Section 14',
  title: 'LLM Orchestration Frameworks',
  intro: 'LangChain, LlamaIndex, LangGraph, and DSPy are the leading frameworks for building LLM applications. Each has a different philosophy. This guide explains what they do, when to use them, and what to avoid.',
  outcome: 'You will choose the right framework for a given use case, understand the core abstractions (chains, agents, indexes, graphs), and know when to use the raw API instead.',
  labIds: [],
  chapters: [
    ch('orch-landscape', 'Landscape', 'Framework landscape', 'Four frameworks, four philosophies.', [
      table('Framework comparison', ['Framework', 'Philosophy', 'Best for'], [
        ['LangChain', 'Composable chains and agents with 100+ integrations', 'Rapid prototyping; has everything but can be complex'],
        ['LlamaIndex', 'Data ingestion and retrieval-first; RAG specialist', 'RAG, document Q&A, structured data Q&A'],
        ['LangGraph', 'State machine for multi-step, looping, multi-agent flows', 'Complex agents with cycles, branching, human-in-the-loop'],
        ['DSPy', 'Declarative prompt optimisation via compilation', 'Optimising prompt pipelines; systematic prompt engineering'],
      ]),
    ]),
    ch('orch-langchain', 'LangChain', 'LangChain core abstractions', 'Chains, tools, and agents.', [
      p('Chain: sequence of LLM calls and transformations. LCEL (LangChain Expression Language): compose chains with | operator. Tool: function the agent can call (web search, calculator, DB query). Agent: LLM that decides which tools to use and in what order.'),
      p('When to use: quickly integrating >3 third-party services, standard RAG pipeline, OpenAI function calling wrapper. When NOT to use: simple single-call LLM apps (overkill), complex stateful agents (use LangGraph instead), performance-critical serving (framework overhead).'),
    ]),
    ch('orch-langgraph', 'LangGraph', 'LangGraph for stateful agents', 'The right tool for complex agent flows.', [
      p('LangGraph models agent flows as a state machine: nodes (LLM calls, tool calls, human review), edges (transitions with optional conditions), state (persisted between nodes). Supports cycles (retry loops), branching (error handling), and streaming (token-level output).'),
      p('Human-in-the-loop: interrupt a node awaiting human input. State is persisted; human reviews and approves; graph resumes from the interrupt point. Used in production at Anthropic (Claude agent workflows) and financial services.'),
    ]),
    ch('orch-raw-api', 'Raw API', 'When to use the raw API', 'Sometimes frameworks are the wrong answer.', [
      p('Use the raw OpenAI/Anthropic SDK directly when: (1) latency matters (framework adds 50–200ms overhead), (2) you have one or two prompts (no abstraction value), (3) you need full control over retry logic and error handling, (4) the framework would hide complexity you need to understand.'),
      faq('Is LangChain dead?', 'No. LangChain 0.3 is significantly more modular and production-ready than v0.1. The criticism was of v0.1 complexity and over-abstraction. For RAG and simple agents, it remains the fastest prototyping path. For complex agents, LangGraph is the preferred choice even from the LangChain team.'),
    ]),
  ],
}

const constitutionalAI: Guide = {
  slug: 'constitutional-ai-rlhf',
  track: 'llm',
  group: 'LLM Safety & Production',
  tier: 'Expert',
  section: 'Section 16',
  title: 'Constitutional AI & RLHF',
  intro: 'RLHF (Reinforcement Learning from Human Feedback) and Constitutional AI (CAI) are the alignment techniques that make LLMs helpful and safe. Understanding them is essential for ML engineers working on foundation models or fine-tuning pipelines.',
  outcome: 'You will understand the RLHF training pipeline (SFT → reward model → PPO), the Constitutional AI variant (self-critique), and their implications for model behaviour.',
  labIds: [],
  chapters: [
    ch('rlhf-overview', 'RLHF', 'RLHF training pipeline', 'Three-stage alignment.', [
      steps(['Supervised Fine-Tuning (SFT): fine-tune base model on high-quality demonstration data (human-written ideal responses)', 'Reward Model (RM): train a classifier on human preference pairs (response A vs B; human labels preferred). RM predicts a scalar reward for any response', 'PPO (Proximal Policy Optimisation): fine-tune the SFT model using RL; maximise RM reward while staying close to SFT policy (KL divergence penalty prevents reward hacking)']),
      p('Used by: OpenAI (InstructGPT, GPT-4), Anthropic (Claude), Meta (LLaMA-2-Chat, LLaMA-3-Instruct), Google (Gemini).'),
    ]),
    ch('rlhf-reward-hacking', 'Reward Hacking', 'Reward hacking and overoptimisation', 'The alignment failure mode.', [
      p('Reward hacking: the model finds ways to maximise the reward score without actually being helpful. Example: very verbose responses receive high scores from human labellers → model learns to be verbose. The reward model is an imperfect proxy for human preference.'),
      p('KL penalty: PPO objective = reward - β × KL(policy || SFT_policy). KL term penalises large deviations from SFT; prevents reward hacking. β controls the trade-off (higher β → more conservative).'),
      myth('More RLHF always improves helpfulness', 'Overoptimising the reward model (too many PPO steps) leads to reward hacking and degraded performance on tasks not in the preference data. The alignment tax is real.'),
    ]),
    ch('rlhf-cai', 'Constitutional AI', 'Constitutional AI (Anthropic)', 'Self-critique as alignment.', [
      p('Constitutional AI: instead of human labellers rating responses, the model critiques and revises its own responses based on a written constitution (principles like "do not help with harmful activities"). Self-critique loop: (1) generate initial response, (2) critique response against constitution, (3) revise response based on critique.'),
      p('Advantage: scalable — the constitution can be updated without expensive human labelling. The constitution encodes organisational values explicitly as text, not implicitly as human preferences.'),
    ]),
    ch('rlhf-dpo', 'DPO', 'Direct Preference Optimisation (DPO)', 'RLHF without the RL.', [
      p('DPO (Rafailov et al., 2023): directly fine-tune the model on preference pairs without training a separate reward model or using PPO. DPO re-parameterises the RL objective into a cross-entropy loss over preference pairs. Simpler, more stable, comparable quality to PPO.'),
      p('Used by: Meta LLaMA-3, Mistral, and most open-source fine-tuned models due to simpler implementation. OpenAI uses a DPO-like approach in GPT-4o fine-tuning.'),
      faq('What is RLAIF?', 'RL from AI Feedback (RLAIF): replace human preference labels with AI-generated labels (from a strong model like Claude or GPT-4). Scales cheaply; quality depends on the judge model. Used by Anthropic for Constitutional AI, by Google for Gemini alignment.'),
    ]),
  ],
}

const multiModalLLM: Guide = {
  slug: 'multi-modal-llm-systems',
  track: 'llm',
  group: 'LLM Foundations',
  tier: 'Advanced',
  section: 'Section 14',
  title: 'Multi-Modal LLM Systems',
  intro: 'Modern LLMs process images, audio, video, and documents alongside text. Multi-modal capabilities unlock new applications — visual QA, document parsing, code from screenshots, voice agents — but also introduce new design challenges.',
  outcome: 'You will design a multi-modal LLM pipeline for image+text inputs, understand vision encoders (ViT, CLIP), and design a document parsing system using LLM OCR.',
  labIds: [],
  chapters: [
    ch('mm-architecture', 'Architecture', 'Multi-modal model architecture', 'How vision and text are fused.', [
      p('Two-stage architecture: (1) Vision encoder (ViT, CLIP) processes image → patch embeddings. (2) Projection layer maps image embeddings to text embedding space. (3) LLM processes concatenated (image embeddings + text tokens). The LLM "reads" the image as a sequence of tokens.'),
      p('LLaVA: lightweight projector (MLP) connects CLIP vision encoder to LLaMA. GPT-4V: proprietary; likely similar architecture. Gemini: natively multi-modal from pre-training (not patched together).'),
    ]),
    ch('mm-document', 'Document Parsing', 'Document parsing with LLMs', 'OCR + LLM for structured extraction.', [
      p('Pipeline: PDF/image → OCR (Tesseract, AWS Textract, Azure DI) → LLM for structure extraction → structured JSON output. For complex layouts (tables, forms, multi-column): use layout-aware models (LayoutLM, Donut) that understand visual position + text.'),
      p('Accuracy vs cost: Textract ($1.50 per 1,000 pages) + GPT-4o for extraction → high accuracy. Claude 3.5 Haiku vision API: direct PDF→text at lower cost. For high-volume pipelines: fine-tune LayoutLM on domain documents → 10× cheaper than GPT-4o.'),
    ]),
    ch('mm-serving', 'Serving', 'Serving multi-modal inputs', 'Image preprocessing and costs.', [
      p('Image preprocessing: resize to max 1024×1024 (most APIs; GPT-4V costs by 512×512 tiles), convert to JPEG (smaller than PNG for photos), strip EXIF metadata (privacy). Input cost: 1024×1024 image ≈ 765 input tokens on GPT-4o.'),
      p('Latency: image encoding adds 200–800 ms on top of text LLM latency. For latency-sensitive applications, pre-process and embed images at upload time; store embeddings; retrieve at inference time.'),
    ]),
    ch('mm-voice', 'Voice', 'Voice agent design', 'Speech-to-speech pipelines.', [
      p('Pipeline: Audio → ASR (Whisper) → text → LLM → text → TTS (ElevenLabs, OpenAI TTS). Latency budget: ASR 200 ms + LLM TTFT 400 ms + TTS 300 ms = ~1 second to first audio byte. With streaming: LLM streams tokens → TTS streams audio → near-real-time.'),
      p('Native multimodal audio: GPT-4o Audio, Gemini Live API process audio natively without ASR/TTS. Lower latency, better emotion/tone understanding. Trade-off: vendor lock-in.'),
    ]),
  ],
}

export const GUIDES_LLM_EXTRA: Guide[] = [
  promptEngineering,
  fineTuningDecision,
  ragAdvanced,
  llmEvaluation,
  semanticCaching,
  llmCostOptimisation,
  llmStreaming,
  productionLLMMonitoring,
  llmOrchestration,
  constitutionalAI,
  multiModalLLM,
]
