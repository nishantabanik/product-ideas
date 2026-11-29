import type { ComponentDef } from './types'
import { BRAND_GROUPS, BRAND_SPECS } from './brand.generated'

const c = (
  type: string, label: string, category: ComponentDef['category'], description: string,
  capacityRps: number, latencyMs: number, costPerMonth: number, hitRatio?: number,
): ComponentDef => ({ type, label, category, description, capacityRps, latencyMs, costPerMonth, hitRatio })

/** Palette. Capacity/latency/cost are teaching approximations, not vendor quotes. */
export const COMPONENTS: ComponentDef[] = [
  // client
  c('web-client', 'Web Client', 'client', 'Browser that issues requests', 1e9, 0, 0),
  c('mobile-client', 'Mobile Client', 'client', 'Native app client', 1e9, 0, 0),
  // compute
  c('app-server', 'Application Server', 'compute', 'Runs business logic', 500, 20, 300),
  c('worker', 'Worker', 'compute', 'Background job processor', 200, 50, 200),
  c('serverless', 'Serverless Function', 'compute', 'On-demand compute, scales to zero', 1000, 35, 150),
  c('image-processor', 'Image Processor', 'compute', 'Resizes and transforms images', 80, 120, 350),
  c('video-transcoder', 'Video Transcoder', 'compute', 'Encodes video renditions', 10, 2000, 900),
  c('search-indexer', 'Search Indexer', 'compute', 'Builds search documents', 300, 40, 250),
  c('websocket-gateway', 'WebSocket Gateway', 'compute', 'Holds long-lived connections', 2000, 5, 300),
  c('presence-service', 'Presence Service', 'compute', 'Tracks online/offline state', 3000, 5, 200),
  c('feed-service', 'Feed Service', 'compute', 'Assembles personalised feeds', 800, 25, 300),
  c('ranking-service', 'Ranking Service', 'compute', 'Ranks candidates', 600, 30, 400),
  c('key-generator', 'Key Generator', 'compute', 'Issues unique ids / short codes', 5000, 2, 100),
  c('job-scheduler', 'Job Scheduler', 'compute', 'Triggers durable jobs on a timer', 100, 5, 120),
  c('auth-service', 'Auth Service', 'compute', 'Verifies identity and tokens', 3000, 8, 200),
  c('notification-service', 'Notification Service', 'compute', 'Fans out notifications', 1000, 15, 250),
  c('model-server', 'Model Server', 'compute', 'Serves live model predictions', 400, 30, 700),
  c('training-job', 'Training Job', 'compute', 'Fits a model to a dataset', 1, 0, 1200),
  c('batch-job', 'Batch Scoring Job', 'compute', 'Large offline scoring/preprocessing run', 300, 0, 500),
  c('stream-processor', 'Stream Processor', 'compute', 'Computes features from event streams', 5000, 10, 400),
  c('data-validator', 'Data Validator', 'compute', 'Rejects bad rows before training', 2000, 5, 150),
  c('labeling-tool', 'Labeling Tool', 'compute', 'Human-in-the-loop labeling', 5, 0, 400),
  c('experiment-tracker', 'Experiment Tracker', 'compute', 'Records runs, params, metrics', 500, 10, 150),
  c('model-registry', 'Model Registry', 'compute', 'Gates model promotion', 500, 10, 150),
  c('embedding-service', 'Embedding Service', 'compute', 'Turns text into vectors', 300, 25, 600),
  c('reranker', 'Reranker', 'compute', 'Cross-encoder rescoring of candidates', 150, 60, 800),
  c('llm-gateway', 'LLM Gateway', 'compute', 'Routes, caches and guards LLM calls', 1000, 10, 300),
  c('llm', 'LLM Inference', 'compute', 'Generates tokens', 40, 1200, 2500),
  c('agent-runtime', 'Agent Runtime', 'compute', 'Plans and executes tool calls', 100, 200, 500),
  c('eval-harness', 'Eval Harness', 'compute', 'Scores outputs against golden sets', 50, 500, 300),
  // networking
  c('load-balancer', 'Load Balancer', 'networking', 'Distributes traffic across replicas', 20000, 1, 250),
  c('api-gateway', 'API Gateway', 'networking', 'Single entry point: auth, routing, quotas', 10000, 3, 300),
  c('cdn', 'CDN', 'networking', 'Edge cache for static and cacheable content', 1e6, 10, 400, 0.9),
  c('dns', 'DNS / Global Traffic Manager', 'networking', 'Routes users to healthy regions', 1e6, 5, 50),
  c('rate-limiter', 'Rate Limiter', 'networking', 'Rejects excess requests', 50000, 1, 120),
  c('service-mesh', 'Service Mesh', 'networking', 'mTLS, retries, traffic splitting', 20000, 2, 200),
  c('email-provider', 'Email Provider', 'networking', 'External email delivery', 500, 300, 100),
  c('push-provider', 'Push Provider', 'networking', 'APNs / FCM delivery', 5000, 100, 100),
  c('payment-gateway', 'Payment Gateway', 'networking', 'Third-party payment processor', 300, 400, 200),
  // database
  c('postgres', 'PostgreSQL', 'database', 'Relational, persistent store', 3000, 8, 600),
  c('read-replica', 'Read Replica', 'database', 'Read-only copy of the primary', 3000, 8, 500),
  c('mysql', 'MySQL', 'database', 'Relational store', 3000, 8, 550),
  c('redis', 'Redis Cache', 'database', 'In-memory key-value cache', 80000, 1, 250, 0.9),
  c('cassandra', 'Cassandra', 'database', 'Wide-column, write-heavy store', 20000, 5, 900),
  c('dynamodb', 'DynamoDB', 'database', 'Managed key-value store', 40000, 5, 700),
  c('mongodb', 'MongoDB', 'database', 'Document store', 8000, 6, 600),
  c('elasticsearch', 'Search Index', 'database', 'Full-text search', 2000, 15, 800),
  c('object-storage', 'Object Storage', 'database', 'Blobs: images, video, files', 1e5, 40, 120),
  c('feature-store', 'Feature Store', 'database', 'Online point lookups for features', 30000, 3, 500),
  c('vector-db', 'Vector Database', 'database', 'ANN search over embeddings', 1500, 15, 900),
  c('data-warehouse', 'Data Warehouse', 'database', 'Analytical columnar store', 50, 2000, 1000),
  c('dataset-store', 'Dataset Store', 'database', 'Versioned training data', 100, 100, 200),
  c('metrics-store', 'Metrics Store', 'database', 'Time-series metrics (TSDB)', 50000, 5, 300),
  c('log-store', 'Log Store', 'database', 'Searchable log storage', 20000, 20, 400),
  c('connection-pool', 'Connection Pooler', 'database', 'Multiplexes DB connections (PgBouncer)', 20000, 1, 100),
  // messaging
  c('queue', 'Message Queue', 'messaging', 'Decouples producers and consumers', 20000, 5, 150),
  c('event-stream', 'Event Stream', 'messaging', 'Durable, ordered, replayable log (Kafka)', 100000, 5, 600),
  c('pubsub', 'Pub/Sub Topic', 'messaging', 'Fan out to independent subscribers', 50000, 5, 200),
  c('dlq', 'Dead Letter Queue', 'messaging', 'Parks poison messages', 1000, 5, 50),
  // reliability
  c('replica', 'Replica', 'reliability', 'Redundant copy of a component', 1e9, 0, 0),
  c('health-check', 'Health Check', 'reliability', 'Removes unhealthy targets', 1e9, 0, 30),
  c('autoscaler', 'Auto Scaling', 'reliability', 'Adjusts replica count to load', 1e9, 0, 50),
  c('circuit-breaker', 'Circuit Breaker', 'reliability', 'Stops calls to failing dependencies', 1e9, 0.5, 30),
  c('retry-policy', 'Retry Policy', 'reliability', 'Bounded retries with jittered backoff', 1e9, 0, 10),
  c('dr-region', 'Disaster Recovery Region', 'reliability', 'Standby region for failover', 1e9, 0, 1500),
  // additions (parity with full palette)
  c('upload-service', 'Upload Service', 'compute', 'Authorizes direct file uploads', 1500, 15, 200),
  c('transcoder', 'Transcoder', 'compute', 'Converts media formats and bitrates', 20, 1500, 800),
  c('manifest-generator', 'Manifest Generator', 'compute', 'Creates HLS/DASH playlists', 2000, 10, 150),
  c('chunking-service', 'Chunking Service', 'compute', 'Splits large files into chunks', 400, 30, 200),
  c('edge-compute', 'Edge Compute', 'compute', 'Runs logic at CDN edge locations', 20000, 5, 300),
  c('config-service', 'Configuration Service', 'compute', 'Distributes versioned runtime config', 10000, 3, 150),
  c('telemetry-collector', 'Telemetry Collector', 'compute', 'Buffers and ships signals', 30000, 2, 150),
  c('collab-engine', 'Collaboration Engine', 'compute', 'Merges concurrent edits (OT/CRDT)', 2000, 10, 400),
  c('media-packager', 'Media Packager', 'compute', 'Packages encoded renditions for streaming', 100, 200, 300),
  c('notification-decider', 'Notification Decision Service', 'compute', 'Decides whether/when/where to notify', 3000, 8, 200),
  c('traffic-router', 'Traffic Router', 'networking', 'Splits or shifts traffic between versions', 30000, 1, 150),
  c('cell-router', 'Cell Router / Directory', 'networking', 'Routes customers to isolated cells', 30000, 2, 200),
  c('sms-provider', 'SMS Provider', 'networking', 'Third-party SMS delivery', 200, 500, 300),
  c('waiting-room', 'Virtual Waiting Room', 'networking', 'Admits users at a controlled rate', 100000, 2, 300),
  c('egress-proxy', 'Egress Proxy', 'networking', 'Controlled outbound access to third parties', 5000, 5, 150),
  c('llm-router', 'LLM Router', 'networking', 'Routes prompts to the right model tier', 3000, 5, 200),
  c('ledger', 'Financial Ledger', 'database', 'Append-only, double-entry transaction record', 2000, 10, 900),
  c('audit-log', 'Audit Log', 'database', 'Durable, tamper-evident change record', 10000, 5, 200),
  c('geo-index', 'Geo Index', 'database', 'Spatial lookups (who/what is nearby)', 20000, 5, 500),
  c('session-registry', 'Session Registry', 'database', 'Maps users to live connections', 50000, 1, 250),
  c('trace-store', 'Trace Store', 'database', 'Distributed trace storage', 20000, 20, 400),
  c('shared-fs', 'Shared Filesystem', 'database', 'Network-attached POSIX filesystem', 500, 15, 400),
  c('graph-store', 'Graph Store', 'database', 'Relationship traversals (social graph)', 5000, 8, 700),
  c('labeling-queue', 'Labeling Queue', 'messaging', 'Routes items to human labelers', 1000, 5, 100),
  c('multi-az', 'Multi-AZ', 'reliability', 'Spreads replicas across availability zones', 1e9, 0, 200),
  c('backup', 'Backup', 'reliability', 'Scheduled point-in-time backups', 1e9, 0, 100),
  c('availability-zone', 'Availability Zone', 'reliability', 'Isolated failure domain inside a region', 1e9, 0, 0),
  // agentic AI & cloud / landing-zone additions (eval-harness already defined above)
  c('agent-planner', 'Agent Planner', 'compute', 'Decomposes goals into step plans and reflection loops', 150, 180, 450),
  c('tool-router', 'Tool Router', 'networking', 'Validates schemas and dispatches function/tool calls', 2000, 8, 180),
  c('mcp-gateway', 'MCP Gateway', 'networking', 'Auth, policy, and routing proxy for MCP tool servers', 1500, 12, 250),
  c('agent-memory', 'Agent Memory', 'database', 'Stores working, episodic, and long-term agent state', 10000, 5, 400),
  c('hitl-gate', 'HITL Approval Gate', 'compute', 'Pauses high-risk actions for human review/approval', 200, 1500, 250),
  c('guardrail-filter', 'Guardrail Filter', 'networking', 'Detects prompt injection, PII leaks, and policy violations', 2000, 15, 250),
  c('semantic-cache', 'Semantic Cache', 'database', 'Vector-similarity cache for repeated LLM/agent prompts', 20000, 4, 350, 0.65),
  c('trace-collector', 'Trace Collector', 'compute', 'Captures agent spans, tool calls, tokens, and cost', 25000, 3, 200),
  c('control-tower', 'Control Tower', 'reliability', 'Landing zone baseline for multi-account governance', 1e9, 0, 200),
  c('org-scp', 'Org Guardrails (SCP)', 'reliability', 'Organization-wide permission boundaries and policies', 1e9, 0, 0),
  c('terraform-state', 'Terraform State Backend', 'database', 'Versioned IaC state storage with distributed locking', 2000, 15, 50),
  c('gitops-controller', 'GitOps Controller', 'compute', 'Continuously reconciles Git manifests to clusters', 1000, 20, 180),
  c('slo-monitor', 'SLO Monitor', 'reliability', 'Tracks SLIs, error budgets, and multi-window burn alerts', 50000, 1, 150),
  c('dr-failover', 'DR Failover Controller', 'reliability', 'Orchestrates automated multi-region DNS/data failover', 1e9, 5, 400),
]

export const COMPONENT_MAP: Record<string, ComponentDef> = Object.fromEntries(COMPONENTS.map(x => [x.type, x]))

// Real cloud services & OSS tools: inherit simulator behaviour from their generic base component.
for (const b of BRAND_SPECS) {
  const base = COMPONENT_MAP[b.base]
  if (!base) throw new Error(`brand ${b.id}: unknown base ${b.base}`)
  const def: ComponentDef = {
    ...base, type: b.id, label: b.label, description: b.description, group: b.group, icon: b.icon, base: b.base,
    ...(b.capacityRps != null ? { capacityRps: b.capacityRps } : {}), ...(b.latencyMs != null ? { latencyMs: b.latencyMs } : {}),
    ...(b.costPerMonth != null ? { costPerMonth: b.costPerMonth } : {}),
  }
  COMPONENTS.push(def)
  COMPONENT_MAP[def.type] = def
}

export const GROUP_META: Record<string, { label: string; parent: string; color: string }> = Object.fromEntries(BRAND_GROUPS.map(g => [g.id, g]))

export const CATEGORY_COLOR: Record<ComponentDef['category'], string> = {
  client: '#38bdf8',
  compute: '#a78bfa',
  networking: '#fbbf24',
  database: '#34d399',
  messaging: '#fb923c',
  reliability: '#f472b6',
}
