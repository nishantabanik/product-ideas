import type { CompanyId, CompanyPack } from './types'

export const COMPANY_PACKS: CompanyPack[] = [
  {
    id: 'meta',
    name: 'Meta',
    tagline: 'Consumer social scale, fan-out timelines, media delivery, and low-latency online ML.',
    problemIds: ['SSA0086', 'SSA0087', 'SSA0085', 'SSA0103', 'SSA0082', 'ML0014'],
    focusSkills: ['Feed fan-out', 'Media pipelines', 'Distributed caching', 'Real-time presence', 'Online ML features'],
    loopStages: [
      { stage: 'Product Architecture', focus: 'End-to-end APIs, data model, feed & media UX trade-offs', durationMin: 45 },
      { stage: 'Systems Deep Dive', focus: 'Sharding, cache invalidation, fan-out vs pull hybrid', durationMin: 45 },
      { stage: 'ML / AI Infrastructure', focus: 'Feature store latency & ranking candidate retrieval', durationMin: 45 },
    ],
  },
  {
    id: 'google',
    name: 'Google',
    tagline: 'Global consistency, petabyte storage, collaborative state, and high-scale search/RAG.',
    problemIds: ['SSA0094', 'SSA0095', 'SSA0096', 'SSA0088', 'SSA0097', 'SSA0099', 'LLM0002'],
    focusSkills: ['Global consistency', 'Search indexing', 'CRDTs & OT', 'Petabyte storage', 'Large-scale RAG'],
    loopStages: [
      { stage: 'Large-Scale System Design', focus: 'Distributed storage, metadata partitioning, consistency bounds', durationMin: 45 },
      { stage: 'Scalability & Bottlenecks', focus: 'Back-of-the-envelope capacity math & tail latency', durationMin: 45 },
      { stage: 'Search & AI Systems', focus: 'Vector + lexical hybrid retrieval and reranking cost', durationMin: 45 },
    ],
  },
  {
    id: 'amazon',
    name: 'Amazon',
    tagline: 'High-throughput partitioned streams, multi-region replication, durability, and FinOps discipline.',
    problemIds: ['SSA0104', 'SSA0105', 'SSA0081', 'SSA0091', 'SSA0032', 'SSA0058'],
    focusSkills: ['Partitioned logs', 'Multi-region replication', 'Inventory locking', 'High availability', 'Cost optimization'],
    loopStages: [
      { stage: 'Leadership + HLD', focus: 'Customer obsession, operational excellence, API & storage design', durationMin: 60 },
      { stage: 'Distributed Storage Deep Dive', focus: 'Quorums, replication lag, durability & failure recovery', durationMin: 60 },
      { stage: 'Bar Raiser Design', focus: 'Scale limits, blast-radius isolation, and unit economics', durationMin: 60 },
    ],
  },
  {
    id: 'uber',
    name: 'Uber',
    tagline: 'Geospatial matching, event-driven outbox guarantees, rate limiting, and real-time ML inference.',
    problemIds: ['SSA0090', 'SSA0082', 'SSA0100', 'SSA0083', 'SSA0040', 'ML0039'],
    focusSkills: ['Geospatial indexing', 'Outbox pattern', 'Rate limiting', 'Metrics ingestion', 'Low-latency ML serving'],
    loopStages: [
      { stage: 'Dispatch & Geo Architecture', focus: 'Location updates, H3/geohash cells, rider-driver matching', durationMin: 45 },
      { stage: 'High-Throughput Backend', focus: 'Event ordering, idempotent state transitions, backpressure', durationMin: 45 },
      { stage: 'Reliability & Observability', focus: 'Time-series telemetry, multi-region failover, latency SLAs', durationMin: 45 },
    ],
  },
  {
    id: 'stripe',
    name: 'Stripe',
    tagline: 'Idempotent payments, double-entry ledgers, reliable webhooks, and strict consistency.',
    problemIds: ['SSA0092', 'SSA0037', 'SSA0040', 'SSA0098', 'SSA0083', 'SSA0059'],
    focusSkills: ['Idempotency keys', 'Double-entry ledgers', 'Transactional outbox', 'Webhook delivery', 'CAP trade-offs'],
    loopStages: [
      { stage: 'Payment API & Idempotency', focus: 'Safe retries, concurrency control, state machines', durationMin: 50 },
      { stage: 'Ledger & Consistency', focus: 'Strong consistency, auditability, dual-write avoidance', durationMin: 50 },
      { stage: 'Failure & Integration Triage', focus: 'Downstream gateway timeouts, webhook backoff & DLQs', durationMin: 45 },
    ],
  },
  {
    id: 'netflix',
    name: 'Netflix',
    tagline: 'Adaptive media CDN delivery, origin shielding, graceful degradation, and recommendation ML.',
    problemIds: ['SSA0089', 'SSA0088', 'SSA0028', 'SSA0061', 'SSA0073', 'ML0002'],
    focusSkills: ['Adaptive video CDN', 'Origin shield', 'Circuit breakers', 'Canary rollouts', 'Batch + online ML'],
    loopStages: [
      { stage: 'Streaming & Edge Delivery', focus: 'Encoding ladders, CDN caching, request collapsing', durationMin: 45 },
      { stage: 'Resilience & Chaos', focus: 'Fallbacks, bulkheads, zero-downtime canary releases', durationMin: 45 },
      { stage: 'Recommendations & ML', focus: 'Offline batch scoring vs real-time personalization', durationMin: 45 },
    ],
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    tagline: 'Collaborative cloud apps, multi-tenant ACL RAG, agentic tool orchestration, and feature flags.',
    problemIds: ['SSA0093', 'SSA0097', 'SSA0084', 'SSA0102', 'LLM0003', 'LLM0004'],
    focusSkills: ['Real-time collaboration', 'Multi-tenant ACL RAG', 'Agent tool routing', 'Feature flag rollout', 'Cloud sync'],
    loopStages: [
      { stage: 'Enterprise Cloud Design', focus: 'Tenant isolation, permissions, scalable sync & storage', durationMin: 45 },
      { stage: 'Realtime & Collaboration', focus: 'WebSockets, presence, CRDTs, conflict resolution', durationMin: 45 },
      { stage: 'Copilot & Agentic AI', focus: 'ACL-filtered retrieval, safe tool calls, human handoff', durationMin: 45 },
    ],
  },
  {
    id: 'atlassian',
    name: 'Atlassian',
    tagline: 'Multi-tenant SaaS collaboration, webhooks, centralized logging, and safe service boundaries.',
    problemIds: ['SSA0097', 'SSA0098', 'SSA0093', 'SSA0101', 'SSA0102', 'SSA0054'],
    focusSkills: ['Collaborative editing', 'Webhook fan-out', 'Log ingestion', 'Feature flags', 'Database per service'],
    loopStages: [
      { stage: 'Architecture & Data Modeling', focus: 'Multi-tenant isolation, noisy-neighbor mitigation', durationMin: 45 },
      { stage: 'Platform & Integrations', focus: 'Webhook reliability, rate limits, progressive delivery', durationMin: 45 },
      { stage: 'Scale & Operations', focus: 'Service decomposition and observability pipelines', durationMin: 45 },
    ],
  },
]

export const companyPackById = (id: CompanyId | string): CompanyPack | undefined =>
  COMPANY_PACKS.find(c => c.id === id)
