import type { ConceptDiagram, ConceptEdge, ConceptNode } from './types'

const d = (
  id: string,
  title: string,
  caption: string,
  nodes: ConceptNode[],
  edges: ConceptEdge[],
): [string, ConceptDiagram] => [id, { id, title, caption, nodes, edges }]

export const DIAGRAMS_EXTRA: Record<string, ConceptDiagram> = Object.fromEntries([
  d('url-shortener-ood-diag', 'URL Shortener OOD Architecture', 'Read-heavy redirect path served via CDN and Redis cache, backed by a sharded key-value store.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'cdn', type: 'cdn', col: 1, row: 0 },
    { id: 'app', type: 'app-server', col: 1, row: 1, label: 'Shortener API' },
    { id: 'cache', type: 'redis', col: 2, row: 0 },
    { id: 'db', type: 'postgres', col: 2, row: 1, label: 'URL Store' },
  ], [
    { from: 'c', to: 'cdn' }, { from: 'cdn', to: 'app' }, { from: 'app', to: 'cache' }, { from: 'app', to: 'db' },
  ]),
  d('parking-lot-diag', 'Parking Lot Concurrency & Pricing', 'Floor-level locks prevent double-booking while pluggable pricing strategies compute exit fees.', [
    { id: 'c', type: 'web-client', col: 0, row: 1, label: 'Entry Gate' },
    { id: 'app', type: 'app-server', col: 1, row: 1, label: 'Lot Service' },
    { id: 'cache', type: 'redis', col: 2, row: 0, label: 'Floor Locks' },
    { id: 'db', type: 'postgres', col: 2, row: 1, label: 'Tickets DB' },
  ], [
    { from: 'c', to: 'app' }, { from: 'app', to: 'cache' }, { from: 'app', to: 'db' },
  ]),
  d('event-sourcing-diag', 'Event Sourcing & CQRS', 'Commands append immutable events to the event store; async projectors update read-optimised views.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'cmd', type: 'app-server', col: 1, row: 0, label: 'Command API' },
    { id: 'q', type: 'event-stream', col: 2, row: 0, label: 'Event Store' },
    { id: 'qry', type: 'app-server', col: 1, row: 2, label: 'Query API' },
    { id: 'db', type: 'postgres', col: 2, row: 2, label: 'Read Projection' },
  ], [
    { from: 'c', to: 'cmd' }, { from: 'cmd', to: 'q' }, { from: 'q', to: 'db' }, { from: 'c', to: 'qry' }, { from: 'qry', to: 'db' },
  ]),
  d('saga-diag', 'Distributed Saga Orchestration', 'A durable orchestrator coordinates local transactions and triggers compensating actions on failure.', [
    { id: 'app', type: 'app-server', col: 0, row: 1, label: 'Saga Orchestrator' },
    { id: 'q', type: 'event-stream', col: 1, row: 1, label: 'Command Bus' },
    { id: 's1', type: 'app-server', col: 2, row: 0, label: 'Payment Service' },
    { id: 's2', type: 'app-server', col: 2, row: 2, label: 'Inventory Service' },
    { id: 'db', type: 'postgres', col: 1, row: 2, label: 'Saga State' },
  ], [
    { from: 'app', to: 'q' }, { from: 'q', to: 's1' }, { from: 'q', to: 's2' }, { from: 'app', to: 'db' },
  ]),
  d('api-gateway-diag', 'API Gateway Edge Pipeline', 'Single entry point handles JWT auth, Redis token-bucket rate limiting, and circuit-broken routing.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'gw', type: 'api-gateway', col: 1, row: 1 },
    { id: 'rl', type: 'redis', col: 2, row: 0, label: 'Rate Limits' },
    { id: 'up', type: 'app-server', col: 2, row: 1, label: 'Upstream Services' },
  ], [
    { from: 'c', to: 'gw' }, { from: 'gw', to: 'rl' }, { from: 'gw', to: 'up' },
  ]),
  d('service-mesh-diag', 'Service Mesh Sidecar Topology', 'Sidecar proxies enforce zero-trust mTLS and emit OpenTelemetry spans without changing app code.', [
    { id: 'a', type: 'app-server', col: 0, row: 1, label: 'Service A + Envoy' },
    { id: 'b', type: 'app-server', col: 2, row: 1, label: 'Service B + Envoy' },
    { id: 'tc', type: 'trace-collector', col: 1, row: 2, label: 'OTel Collector' },
  ], [
    { from: 'a', to: 'b', label: 'mTLS' }, { from: 'a', to: 'tc' }, { from: 'b', to: 'tc' },
  ]),
  d('multi-tenant-diag', 'Multi-Tenant SaaS Isolation', 'Per-tenant rate limiting and database row-level security isolate noisy neighbours on shared infra.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'gw', type: 'api-gateway', col: 1, row: 1 },
    { id: 'app', type: 'app-server', col: 2, row: 1, label: 'Tenant Context' },
    { id: 'db', type: 'postgres', col: 3, row: 1, label: 'RLS Database' },
  ], [
    { from: 'c', to: 'gw' }, { from: 'gw', to: 'app' }, { from: 'app', to: 'db' },
  ]),
  d('zero-downtime-diag', 'Zero-Downtime Canary & Expand-Contract', 'Canary load balancing shifts traffic gradually while backward-compatible DB migrations keep both versions safe.', [
    { id: 'lb', type: 'load-balancer', col: 0, row: 1 },
    { id: 'v1', type: 'app-server', col: 1, row: 0, label: 'v1 (95%)' },
    { id: 'v2', type: 'app-server', col: 1, row: 2, label: 'v2 Canary (5%)' },
    { id: 'db', type: 'postgres', col: 2, row: 1, label: 'Dual-Schema DB' },
  ], [
    { from: 'lb', to: 'v1' }, { from: 'lb', to: 'v2' }, { from: 'v1', to: 'db' }, { from: 'v2', to: 'db' },
  ]),
  d('idempotency-diag', 'Idempotency & Exactly-Once Processing', 'Client idempotency keys are checked atomically in Redis and DB unique constraints to prevent duplicate writes.', [
    { id: 'c', type: 'web-client', col: 0, row: 1 },
    { id: 'app', type: 'app-server', col: 1, row: 1 },
    { id: 'cache', type: 'redis', col: 2, row: 0, label: 'Idempotency Cache' },
    { id: 'db', type: 'postgres', col: 2, row: 1, label: 'Unique Key Constraint' },
  ], [
    { from: 'c', to: 'app' }, { from: 'app', to: 'cache' }, { from: 'app', to: 'db' },
  ]),
  d('data-partitioning-diag', 'Consistent Hashing & Shard Routing', 'Consistent hash ring routes keys across shards while salted prefixes mitigate celebrity hot keys.', [
    { id: 'app', type: 'app-server', col: 0, row: 1, label: 'Shard Router' },
    { id: 's1', type: 'postgres', col: 1, row: 0, label: 'Shard A-M' },
    { id: 's2', type: 'postgres', col: 1, row: 2, label: 'Shard N-Z' },
  ], [
    { from: 'app', to: 's1' }, { from: 'app', to: 's2' },
  ]),
  d('consensus-diag', 'Raft Consensus Quorum', 'A Raft leader replicates log entries to a majority quorum (2f+1 nodes) before committing.', [
    { id: 'l', type: 'app-server', col: 0, row: 1, label: 'Leader' },
    { id: 'f1', type: 'postgres', col: 1, row: 0, label: 'Follower 1' },
    { id: 'f2', type: 'postgres', col: 1, row: 2, label: 'Follower 2' },
  ], [
    { from: 'l', to: 'f1', label: 'AppendEntries' }, { from: 'l', to: 'f2', label: 'AppendEntries' },
  ]),
  d('wal-diag', 'Write-Ahead Log & Streaming Replication', 'Sequential WAL writes guarantee crash recovery and stream row/page changes to standby replicas.', [
    { id: 'app', type: 'app-server', col: 0, row: 1 },
    { id: 'db', type: 'postgres', col: 1, row: 1, label: 'Primary + WAL' },
    { id: 'rep', type: 'read-replica', col: 2, row: 1, label: 'Standby Replica' },
  ], [
    { from: 'app', to: 'db' }, { from: 'db', to: 'rep', label: 'WAL stream' },
  ]),
  d('collab-diag', 'Real-Time Collaboration (OT / CRDT)', 'Multiplayer clients sync operations over WebSockets and converge deterministically via CRDTs.', [
    { id: 'c1', type: 'web-client', col: 0, row: 0, label: 'Editor A' },
    { id: 'c2', type: 'web-client', col: 0, row: 2, label: 'Editor B' },
    { id: 'ws', type: 'app-server', col: 1, row: 1, label: 'Session Server' },
    { id: 's3', type: 'object-storage', col: 2, row: 1, label: 'Snapshot Store' },
  ], [
    { from: 'c1', to: 'ws' }, { from: 'c2', to: 'ws' }, { from: 'ws', to: 's3' },
  ]),
  d('mlops-diag', 'Automated MLOps Pipeline', 'Scheduled or drift-triggered training logs artifacts to a registry and promotes models through evaluation gates.', [
    { id: 'q', type: 'queue', col: 0, row: 1, label: 'Trigger' },
    { id: 'tr', type: 'app-server', col: 1, row: 1, label: 'Trainer' },
    { id: 's3', type: 'object-storage', col: 2, row: 0, label: 'Model Registry' },
    { id: 'ev', type: 'eval-harness', col: 2, row: 2, label: 'Eval Gate' },
  ], [
    { from: 'q', to: 'tr' }, { from: 'tr', to: 's3' }, { from: 'tr', to: 'ev' },
  ]),
  d('feature-store-diag', 'Dual-Store Feature Architecture', 'Offline Parquet store powers point-in-time training joins while online Redis serves <5ms inference.', [
    { id: 's3', type: 'object-storage', col: 0, row: 0, label: 'Offline Store' },
    { id: 'mat', type: 'app-server', col: 1, row: 1, label: 'Materialiser' },
    { id: 'redis', type: 'redis', col: 2, row: 1, label: 'Online Store' },
  ], [
    { from: 's3', to: 'mat' }, { from: 'mat', to: 'redis' },
  ]),
  d('llm-eval-diag', 'LLM Evaluation & Guardrail Loop', 'Requests pass guardrail filters while an offline eval harness scores golden datasets via LLM-as-judge.', [
    { id: 'gf', type: 'guardrail-filter', col: 0, row: 1 },
    { id: 'llm', type: 'llm-gateway', col: 1, row: 1 },
    { id: 'eh', type: 'eval-harness', col: 2, row: 0 },
    { id: 'sc', type: 'semantic-cache', col: 2, row: 2 },
  ], [
    { from: 'gf', to: 'llm' }, { from: 'llm', to: 'eh' }, { from: 'gf', to: 'sc' },
  ]),
  d('agentic-loop-diag', 'Bounded Agentic Loop & MCP Architecture', 'Agent planner coordinates LLM reasoning, permissioned MCP tools, HITL gates, and trace observability.', [
    { id: 'ap', type: 'agent-planner', col: 0, row: 1 },
    { id: 'am', type: 'agent-memory', col: 1, row: 0 },
    { id: 'mcp', type: 'mcp-gateway', col: 1, row: 1 },
    { id: 'hitl', type: 'hitl-gate', col: 2, row: 1 },
    { id: 'tc', type: 'trace-collector', col: 1, row: 2 },
  ], [
    { from: 'ap', to: 'am' }, { from: 'ap', to: 'mcp' }, { from: 'mcp', to: 'hitl' }, { from: 'ap', to: 'tc' },
  ]),
])

export const GUIDE_DIAGRAM_EXTRA: Record<string, string> = {
  // Software extra (20)
  'url-shortener-ood': 'url-shortener-ood-diag',
  'parking-lot-system': 'parking-lot-diag',
  'event-sourcing-cqrs': 'event-sourcing-diag',
  'distributed-transactions-saga': 'saga-diag',
  'api-gateway-design': 'api-gateway-diag',
  'service-mesh-observability': 'service-mesh-diag',
  'multi-tenant-saas': 'multi-tenant-diag',
  'zero-downtime-deployments': 'zero-downtime-diag',
  'idempotency-exactly-once': 'idempotency-diag',
  'rate-limiting-architectures': 'api-gateway-diag',
  'data-partitioning-strategies': 'data-partitioning-diag',
  'consensus-algorithms': 'consensus-diag',
  'write-ahead-log-durability': 'wal-diag',
  'real-time-collaboration': 'collab-diag',
  'global-cdn-architecture': 'url-shortener-ood-diag',
  'distributed-tracing-systems': 'service-mesh-diag',
  'social-media-feed-ood': 'event-sourcing-diag',
  'hotel-booking-system': 'parking-lot-diag',
  'library-management-system': 'parking-lot-diag',
  'circuit-breaker-patterns': 'api-gateway-diag',

  // ML extra (8)
  'mlops-pipeline-design': 'mlops-diag',
  'feature-store-architecture': 'feature-store-diag',
  'model-registry-versioning': 'mlops-diag',
  'ab-testing-ml': 'mlops-diag',
  'ml-monitoring-drift-detection': 'mlops-diag',
  'distributed-training-systems': 'feature-store-diag',
  'recommendation-system-architecture': 'feature-store-diag',
  'real-time-ml-inference': 'feature-store-diag',

  // LLM extra (12)
  'prompt-engineering-context': 'llm-eval-diag',
  'fine-tuning-decision-framework': 'llm-eval-diag',
  'rag-advanced-patterns': 'llm-eval-diag',
  'llm-guardrails-safety': 'llm-eval-diag',
  'llm-evaluation-evals-lab': 'llm-eval-diag',
  'semantic-caching-llm': 'llm-eval-diag',
  'llm-cost-optimization': 'llm-eval-diag',
  'llm-streaming-latency': 'llm-eval-diag',
  'production-llm-monitoring': 'llm-eval-diag',
  'llm-orchestration-frameworks': 'agentic-loop-diag',
  'constitutional-ai-rlhf': 'llm-eval-diag',
  'multi-modal-llm-systems': 'llm-eval-diag',

  // Agentic AI (14)
  'agent-loop-react': 'agentic-loop-diag',
  'tool-use-function-calling': 'agentic-loop-diag',
  'agent-memory-state': 'agentic-loop-diag',
  'planning-reflection-agents': 'agentic-loop-diag',
  'multi-agent-orchestration': 'agentic-loop-diag',
  'mcp-integration-patterns': 'agentic-loop-diag',
  'human-in-the-loop-systems': 'agentic-loop-diag',
  'prompt-injection-agent-safety': 'agentic-loop-diag',
  'agent-observability-tracing': 'agentic-loop-diag',
  'agent-evaluation-frameworks': 'agentic-loop-diag',
  'autonomous-coding-agents': 'agentic-loop-diag',
  'production-agentic-systems': 'agentic-loop-diag',
  'agent-cost-resource-management': 'agentic-loop-diag',
  'research-information-agents': 'agentic-loop-diag',
}

export const CHAPTER_RULES_EXTRA: Record<string, { test: RegExp; id: string }[]> = {}
