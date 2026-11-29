import type { Problem } from './types'

const n = (id: string, type: string, col: number, row = 0) => ({ id, type, x: 40 + col * 220, y: 200 + row * 140 })
const e = (...pairs: [string, string][]): [string, string][] => pairs

export const PROBLEMS_LLM_EXTRA: Problem[] = [
  {
    id: 'LLM0009', buildId: 'LLM0009', fixId: 'FTL0009',
    slug: 'design-semantic-cache-llm',
    title: 'Design a Semantic Cache for LLM Serving',
    track: 'llm', section: 'LLM Performance', level: 'medium', minutes: 25,
    concepts: ['semantic cache', 'vector similarity', 'cost reduction'],
    playable: true,
    statement: 'Design a semantic cache in front of an LLM gateway that serves semantically similar queries (cosine > 0.92) in <15 ms and cuts LLM API cost by 40%.',
    hint: 'Embed query, search vector DB, hit returns cached response, miss calls LLM gateway and stores result.',
    requirements: [
      { id: 'r1', text: 'Vector DB for semantic cache lookup', check: { type: 'hasComponent', component: 'vector-db' }, points: 35 },
      { id: 'r2', text: 'LLM gateway for cache misses', check: { type: 'hasComponent', component: 'llm-gateway' }, points: 35 },
      { id: 'r3', text: 'Semantic cache layer', check: { type: 'hasComponent', component: 'semantic-cache' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('api','app-server',1), n('sc','semantic-cache',2), n('vdb','vector-db',3), n('llm','llm-gateway',3,1)], edges: e(['c','api'],['api','sc'],['sc','vdb'],['sc','llm']), explain: 'Incoming query hits semantic cache -> checks vector DB for cosine > 0.92 -> on miss routes to LLM gateway and writes back.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('llm','llm-gateway',2)], edges: e(['c','api'],['api','llm']) },
  },
  {
    id: 'LLM0010', buildId: 'LLM0010', fixId: 'FTL0010',
    slug: 'design-llm-guardrail-pipeline',
    title: 'Design a Multi-Layer LLM Guardrail Pipeline',
    track: 'security', section: 'LLM & GenAI Security', level: 'hard', minutes: 30,
    concepts: ['guardrails', 'PII redaction', 'prompt injection defense'],
    playable: true,
    statement: 'Design an enterprise LLM proxy with input PII redaction, prompt injection detection, output toxicity filtering, and fallback handling.',
    hint: 'Place guardrail-filter before and after the LLM gateway, with trace-collector logging triggers.',
    requirements: [
      { id: 'r1', text: 'Guardrail filter for input/output checks', check: { type: 'hasComponent', component: 'guardrail-filter' }, points: 40 },
      { id: 'r2', text: 'LLM gateway for model inference', check: { type: 'hasComponent', component: 'llm-gateway' }, points: 30 },
      { id: 'r3', text: 'Trace collector for audit logging', check: { type: 'hasComponent', component: 'trace-collector' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('api','app-server',1), n('gf','guardrail-filter',2), n('llm','llm-gateway',3), n('tc','trace-collector',4)], edges: e(['c','api'],['api','gf'],['gf','llm'],['gf','tc'],['llm','tc']), explain: 'Requests pass through guardrail-filter for PII/injection checks before hitting LLM gateway; responses are validated and logged to trace-collector.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('llm','llm-gateway',2)], edges: e(['c','api'],['api','llm']) },
  },
  {
    id: 'LLM0011', buildId: 'LLM0011', fixId: 'FTL0011',
    slug: 'design-llm-eval-pipeline',
    title: 'Design an Automated LLM Eval & Regression Gate',
    track: 'llm', section: 'LLM Safety & Production', level: 'hard', minutes: 30,
    concepts: ['LLM-as-judge', 'golden dataset', 'CI gate'],
    playable: true,
    statement: 'Design an automated evaluation pipeline that runs 500 golden prompts against a candidate model, scores via LLM-as-judge, and blocks rollout on >5% regression.',
    hint: 'Connect eval-harness to llm-gateway and postgres for golden datasets and baseline scores.',
    requirements: [
      { id: 'r1', text: 'Eval harness for rubric scoring', check: { type: 'hasComponent', component: 'eval-harness' }, points: 40 },
      { id: 'r2', text: 'LLM gateway for candidate & judge calls', check: { type: 'hasComponent', component: 'llm-gateway' }, points: 30 },
      { id: 'r3', text: 'Database for golden dataset & baselines', check: { type: 'hasComponent', component: 'postgres' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('q','queue',1), n('eh','eval-harness',2), n('llm','llm-gateway',3), n('db','postgres',3,1)], edges: e(['c','q'],['q','eh'],['eh','llm'],['eh','db']), explain: 'CI triggers eval-harness via queue; harness loads golden prompts from DB, invokes candidate and judge models via LLM gateway, and records regression diffs.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('llm','llm-gateway',2)], edges: e(['c','api'],['api','llm']) },
  },
  {
    id: 'LLM0012', buildId: 'LLM0012', fixId: 'FTL0012',
    slug: 'design-hybrid-rag-rerank',
    title: 'Design a Hybrid RAG + Cross-Encoder Rerank System',
    track: 'llm', section: 'RAG & Retrieval', level: 'hard', minutes: 35,
    concepts: ['hybrid search', 'RRF', 'cross-encoder rerank'],
    playable: true,
    statement: 'Design a production RAG pipeline combining BM25 keyword search, vector search with RRF fusion, and a cross-encoder reranker under 400 ms.',
    hint: 'Combine elasticsearch and vector DB, rerank in app-server, then call LLM gateway.',
    requirements: [
      { id: 'r1', text: 'Vector DB for dense retrieval', check: { type: 'hasComponent', component: 'vector-db' }, points: 35 },
      { id: 'r2', text: 'App server for RRF + reranking', check: { type: 'hasComponent', component: 'app-server' }, points: 35 },
      { id: 'r3', text: 'LLM gateway for grounded generation', check: { type: 'hasComponent', component: 'llm-gateway' }, points: 30 },
    ],
    solution: { nodes: [n('c','web-client',0), n('api','app-server',1), n('vdb','vector-db',2), n('search','elasticsearch',2,1), n('llm','llm-gateway',3)], edges: e(['c','api'],['api','vdb'],['api','search'],['api','llm']), explain: 'App server fans out queries to both vector DB and elasticsearch, fuses ranks via RRF, reranks top-20, and passes grounded chunks to LLM gateway.' },
    broken: { nodes: [n('c','web-client',0), n('api','app-server',1), n('llm','llm-gateway',2)], edges: e(['c','api'],['api','llm']) },
  },
  ...[
    ['Design a Prompt Caching Gateway', 'LLM Foundations', 'medium'],
    ['Design a Fine-Tuning Data Curation Pipeline', 'LLM Foundations', 'medium'],
    ['Design a Multi-Model Cost Router', 'LLM Performance', 'medium'],
    ['Design a Streaming SSE Token Proxy', 'LLM Performance', 'medium'],
    ['Design a Multi-Modal Document Extraction Pipeline', 'LLM Foundations', 'hard'],
    ['Design a Production LLM Observability Stack', 'LLM Safety & Production', 'hard'],
  ].map(([title, section, level], i) => {
    const idx = i + 13
    const id = `LLM${String(idx).padStart(4, '0')}`
    const fixId = `FTL${String(idx).padStart(4, '0')}`
    return {
      id, buildId: id, fixId,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title, track: 'llm' as const, section, level: level as 'easy' | 'medium' | 'hard',
      minutes: level === 'hard' ? 35 : 25,
      concepts: ['llm-systems', 'production-ai'],
      playable: false,
    }
  }),
]
