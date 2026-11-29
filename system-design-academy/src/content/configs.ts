import { COMPONENT_MAP } from './components'

export interface ConfigField { key: string; label: string; options: string[]; default: string; help?: string }

const REGION: ConfigField = { key: 'region', label: 'Region', options: ['us-east', 'us-west', 'eu-central', 'eu-west', 'ap-south', 'ap-southeast', 'sa-east'], default: 'us-east' }
const INSTANCE: ConfigField = { key: 'instance', label: 'Instance size', options: ['small (2 vCPU / 4 GB)', 'medium (4 vCPU / 16 GB)', 'large (8 vCPU / 32 GB)', 'xlarge (16 vCPU / 64 GB)'], default: 'medium (4 vCPU / 16 GB)' }
const EN = ['Disabled', 'Enabled']
const onOff = (key: string, label: string, help?: string, def = 'Disabled'): ConfigField => ({ key, label, options: EN, default: def, help })

/** Per-type configuration fields shown in the Details panel. Values are strings so problems can check them. */
export const CONFIG: Record<string, ConfigField[]> = {
  'load-balancer': [
    { key: 'layer', label: 'Layer', options: ['Layer 4', 'Layer 7'], default: 'Layer 7', help: 'L4 balances TCP connections; L7 understands HTTP paths, headers and cookies.' },
    { key: 'algorithm', label: 'Algorithm', options: ['Round Robin', 'Weighted Round Robin', 'Least Connections', 'Least Response Time', 'IP Hash', 'Consistent Hash'], default: 'Round Robin' },
    onOff('healthChecks', 'Health checks', 'Probes each backend and stops routing to the ones that fail.'),
    onOff('sticky', 'Session affinity (sticky sessions)', "Pins a client to one backend. Fixes routing, not durability: that server's crash still loses any session it alone held."),
    onOff('readAfterWrite', 'Read-after-write consistency', "Sends a user's own reads to the primary for a short window after they write, so they never see stale data."),
    REGION,
  ],
  'api-gateway': [onOff('auth', 'Authentication', undefined, 'Enabled'), onOff('rateLimit', 'Per-client rate limit'), onOff('caching', 'Response caching'), { key: 'protocol', label: 'Protocol', options: ['REST', 'GraphQL', 'gRPC'], default: 'REST' }, REGION],
  'cdn': [{ key: 'ttl', label: 'Cache TTL', options: ['60s', '5m', '1h', '1d', '1y (versioned assets)'], default: '1h' }, onOff('originShield', 'Origin shield'), onOff('edgeCompute', 'Edge personalization'), { key: 'invalidation', label: 'Invalidation', options: ['TTL only', 'Purge on deploy', 'Versioned URLs'], default: 'TTL only' }],
  'rate-limiter': [{ key: 'algorithm', label: 'Algorithm', options: ['Token Bucket', 'Leaky Bucket', 'Fixed Window', 'Sliding Window'], default: 'Token Bucket' }, { key: 'scope', label: 'Scope', options: ['Per IP', 'Per API key', 'Per user', 'Global'], default: 'Per API key' }, { key: 'store', label: 'Counter store', options: ['Local memory', 'Shared Redis'], default: 'Local memory' }],
  'app-server': [INSTANCE, { key: 'state', label: 'Session state', options: ['Local memory', 'Shared store'], default: 'Local memory', help: 'Local memory is lost when the server dies or the user lands elsewhere.' }, onOff('autoscale', 'Autoscaling'), REGION],
  'worker': [INSTANCE, { key: 'concurrency', label: 'Concurrency per worker', options: ['1', '4', '16', '64'], default: '4' }, onOff('pool', 'Dedicated pool (isolated from API)')],
  'serverless': [{ key: 'memory', label: 'Memory', options: ['128 MB', '512 MB', '1 GB', '4 GB'], default: '512 MB' }, onOff('provisioned', 'Provisioned concurrency (no cold starts)')],
  'model-server': [INSTANCE, { key: 'accelerator', label: 'Accelerator', options: ['CPU', 'GPU T4', 'GPU A10', 'GPU H100'], default: 'CPU' }, onOff('batching', 'Dynamic batching'), onOff('warmup', 'Warm-up before serving')],
  'postgres': [{ key: 'role', label: 'Role', options: ['Standalone', 'Primary', 'Primary + sync standby'], default: 'Standalone' }, { key: 'maxConn', label: 'Max connections', options: ['100', '200', '500'], default: '100' }, onOff('pitr', 'Point-in-time recovery'), onOff('autoFailover', 'Automatic failover'), REGION],
  'mysql': [{ key: 'role', label: 'Role', options: ['Standalone', 'Primary', 'Group replication'], default: 'Standalone' }, { key: 'maxConn', label: 'Max connections', options: ['100', '200', '500'], default: '100' }, REGION],
  'read-replica': [{ key: 'replication', label: 'Replication', options: ['Asynchronous', 'Synchronous'], default: 'Asynchronous', help: 'Async replicas can lag; sync replicas add write latency.' }, REGION],
  'redis': [{ key: 'strategy', label: 'Write strategy', options: ['Cache-aside', 'Write-through', 'Write-back', 'Write-around'], default: 'Cache-aside' }, { key: 'ttl', label: 'TTL', options: ['10s', '60s', '5m', '1h', 'None'], default: '5m' }, onOff('jitter', 'TTL jitter'), onOff('singleFlight', 'Single-flight refresh'), { key: 'eviction', label: 'Eviction', options: ['LRU', 'LFU', 'TTL', 'noeviction'], default: 'LRU' }, { key: 'failure', label: 'On cache failure', options: ['Fail-open', 'Fail-closed'], default: 'Fail-open' }],
  'cassandra': [{ key: 'consistency', label: 'Consistency level', options: ['ONE', 'QUORUM', 'ALL'], default: 'QUORUM' }, { key: 'rf', label: 'Replication factor', options: ['1', '3', '5'], default: '3' }],
  'dynamodb': [{ key: 'capacity', label: 'Capacity mode', options: ['On-demand', 'Provisioned'], default: 'On-demand' }, { key: 'reads', label: 'Reads', options: ['Eventually consistent', 'Strongly consistent'], default: 'Eventually consistent' }, onOff('globalTables', 'Global tables')],
  'vector-db': [{ key: 'index', label: 'Index', options: ['Flat', 'HNSW', 'IVF-PQ'], default: 'HNSW' }, { key: 'shards', label: 'Shards', options: ['1', '2', '4', '6', '8'], default: '1' }, onOff('quantization', 'Quantization'), onOff('hybrid', 'Hybrid (BM25 + dense)'), onOff('aclFilter', 'Mandatory ACL pre-filter')],
  'object-storage': [{ key: 'class', label: 'Storage class', options: ['Standard', 'Infrequent access', 'Archive'], default: 'Standard' }, onOff('presigned', 'Presigned URLs'), onOff('lifecycle', 'Lifecycle rules'), onOff('versioning', 'Versioning')],
  'queue': [onOff('retry', 'Retries with backoff'), onOff('dlq', 'Dead-letter queue'), { key: 'ordering', label: 'Ordering', options: ['None', 'FIFO per key'], default: 'None' }, { key: 'priority', label: 'Priority lanes', options: ['Single', 'High / Low'], default: 'Single' }, { key: 'visibility', label: 'Visibility timeout', options: ['30s', '5m', '15m'], default: '30s' }],
  'event-stream': [{ key: 'partitions', label: 'Partitions', options: ['3', '12', '48', '96'], default: '3' }, { key: 'rf', label: 'Replication factor', options: ['1', '3'], default: '1' }, { key: 'retention', label: 'Retention', options: ['1 day', '7 days', '30 days', 'Forever'], default: '7 days' }, { key: 'delivery', label: 'Delivery', options: ['At-least-once', 'Exactly-once (idempotent producer + txn)'], default: 'At-least-once' }],
  'pubsub': [{ key: 'delivery', label: 'Delivery', options: ['At-most-once', 'At-least-once'], default: 'At-least-once' }, onOff('filtering', 'Subscription filtering')],
  'circuit-breaker': [{ key: 'threshold', label: 'Failure threshold', options: ['5%', '20%', '50%'], default: '20%' }, { key: 'cooldown', label: 'Open duration', options: ['5s', '30s', '60s'], default: '30s' }, onOff('fallback', 'Fallback response', undefined, 'Enabled')],
  'retry-policy': [{ key: 'attempts', label: 'Max attempts', options: ['1', '3', '5', 'Unlimited'], default: '3' }, { key: 'backoff', label: 'Backoff', options: ['None', 'Exponential', 'Exponential + jitter'], default: 'Exponential + jitter' }, onOff('budget', 'Retry budget')],
  'health-check': [{ key: 'interval', label: 'Interval', options: ['5s', '10s', '30s'], default: '10s' }, { key: 'type', label: 'Probe', options: ['TCP', 'HTTP /health', 'Deep (dependencies)'], default: 'HTTP /health' }],
  'autoscaler': [{ key: 'signal', label: 'Scaling signal', options: ['CPU', 'Request rate', 'Queue depth', 'Queue age', 'Custom'], default: 'CPU' }, { key: 'min', label: 'Min replicas', options: ['1', '2', '3', '5'], default: '2' }, onOff('warmPool', 'Warm pool')],
  'dr-region': [{ key: 'mode', label: 'Mode', options: ['Backup & restore', 'Pilot light', 'Warm standby', 'Active-active'], default: 'Warm standby' }, { key: 'rpo', label: 'RPO', options: ['0', '1 min', '15 min', '1 h'], default: '15 min' }, { key: 'rto', label: 'RTO', options: ['1 min', '15 min', '2 h'], default: '15 min' }, REGION],
  'llm-gateway': [onOff('semanticCache', 'Semantic cache'), { key: 'abstain', label: 'Abstention floor', options: ['Off', '0.15', '0.25', '0.35'], default: 'Off' }, onOff('guardrails', 'Guardrails'), { key: 'cacheKey', label: 'Cache key', options: ['Query text', 'Query + caller identity + ACL version'], default: 'Query text' }],
  'llm': [{ key: 'tier', label: 'Model tier', options: ['Small', 'Medium', 'Frontier'], default: 'Medium' }, onOff('streaming', 'Streaming', undefined, 'Enabled'), onOff('promptCache', 'Prompt caching')],
  'reranker': [{ key: 'depth', label: 'Rerank depth', options: ['10', '20', '50', '100', '200'], default: '50' }],
  'model-registry': [onOff('approval', 'Approval gate', undefined, 'Enabled'), { key: 'rollout', label: 'Rollout', options: ['Direct', 'Canary 1%', 'Blue/green', 'Shadow'], default: 'Canary 1%' }],
  'feature-store': [{ key: 'freshness', label: 'Freshness', options: ['Batch daily', 'Hourly', 'Streaming'], default: 'Batch daily' }, onOff('pointInTime', 'Point-in-time joins')],
  'connection-pool': [{ key: 'mode', label: 'Pool mode', options: ['Session', 'Transaction', 'Statement'], default: 'Transaction' }, { key: 'size', label: 'Server pool size', options: ['20', '50', '100'], default: '50' }],
  'eval-harness': [
    { key: 'dataset', label: 'Eval dataset', options: ['Golden set (CI)', 'Production sample', 'Adversarial red-team'], default: 'Golden set (CI)' },
    { key: 'judge', label: 'Judge mode', options: ['Deterministic + LLM-as-judge', 'Exact/regex only', 'Human review'], default: 'Deterministic + LLM-as-judge' },
    onOff('regressionGate', 'Block release on regression', undefined, 'Enabled'),
  ],
  'agent-planner': [
    { key: 'loopBudget', label: 'Max loop budget', options: ['3 steps', '8 steps', '16 steps', '32 steps'], default: '8 steps' },
    { key: 'pattern', label: 'Planning pattern', options: ['ReAct', 'Plan-and-Execute', 'Reflexion', 'Supervisor'], default: 'ReAct' },
    onOff('reflection', 'Self-reflection'),
    REGION,
  ],
  'tool-router': [
    { key: 'validation', label: 'Schema validation', options: ['Strict JSON Schema', 'Best-effort', 'None'], default: 'Strict JSON Schema' },
    onOff('idempotent', 'Idempotency keys'),
    { key: 'timeout', label: 'Tool timeout', options: ['2s', '5s', '15s', '60s'], default: '5s' },
  ],
  'mcp-gateway': [
    { key: 'auth', label: 'Authentication', options: ['OAuth 2.1 + RBAC', 'API Key', 'None'], default: 'OAuth 2.1 + RBAC' },
    onOff('allowlist', 'Tool allowlist'),
    onOff('audit', 'Audit logging', undefined, 'Enabled'),
    REGION,
  ],
  'agent-memory': [
    { key: 'scope', label: 'Memory scope', options: ['Session only', 'Episodic + Vector', 'Cross-session persistent'], default: 'Episodic + Vector' },
    { key: 'ttl', label: 'Retention TTL', options: ['1h', '24h', '30d', 'Forever'], default: '30d' },
    onOff('piiRedact', 'PII redaction'),
  ],
  'hitl-gate': [
    { key: 'trigger', label: 'Approval trigger', options: ['All writes', 'High-risk tools only', 'Low-confidence only', 'Disabled'], default: 'High-risk tools only' },
    { key: 'timeoutAction', label: 'On timeout', options: ['Fail-closed (deny)', 'Escalate', 'Auto-approve'], default: 'Fail-closed (deny)' },
    { key: 'sla', label: 'Reviewer SLA', options: ['5m', '15m', '1h'], default: '15m' },
  ],
  'guardrail-filter': [
    onOff('injectionCheck', 'Prompt-injection shield', undefined, 'Enabled'),
    onOff('piiMask', 'PII masking'),
    { key: 'mode', label: 'Enforcement mode', options: ['Block & log', 'Shadow audit', 'Redact'], default: 'Block & log' },
  ],
  'semantic-cache': [
    { key: 'similarity', label: 'Similarity threshold', options: ['0.88', '0.92', '0.95', 'Exact only'], default: '0.92' },
    { key: 'ttl', label: 'TTL', options: ['5m', '1h', '24h', '7d'], default: '1h' },
    { key: 'cacheKey', label: 'Cache key', options: ['Embedding + tenant', 'Embedding only'], default: 'Embedding + tenant' },
  ],
  'trace-collector': [
    { key: 'sampling', label: 'Sampling', options: ['100% errors + 10% ok', '100% (full)', '1% head'], default: '100% errors + 10% ok' },
    onOff('tokenCost', 'Track token & tool cost', undefined, 'Enabled'),
    { key: 'retention', label: 'Retention', options: ['7d', '30d', '90d'], default: '30d' },
  ],
  'control-tower': [
    { key: 'structure', label: 'Account structure', options: ['Multi-account OU hierarchy', 'Single shared account'], default: 'Multi-account OU hierarchy' },
    onOff('centralLogs', 'Centralized audit log archive', undefined, 'Enabled'),
    onOff('sso', 'Federated SSO', undefined, 'Enabled'),
    REGION,
  ],
  'org-scp': [
    { key: 'regionLock', label: 'Region guardrail', options: ['Allowed regions only', 'Global (unrestricted)'], default: 'Allowed regions only' },
    onOff('denyRoot', 'Deny root & public S3', undefined, 'Enabled'),
    onOff('enforceKms', 'Require encryption', undefined, 'Enabled'),
  ],
  'terraform-state': [
    { key: 'locking', label: 'State locking', options: ['State lock enabled', 'No locking'], default: 'State lock enabled' },
    onOff('versioning', 'State versioning', undefined, 'Enabled'),
    onOff('encryption', 'Encrypt state at rest', undefined, 'Enabled'),
  ],
  'gitops-controller': [
    { key: 'sync', label: 'Sync policy', options: ['Auto-sync + self-heal', 'Auto-sync', 'Manual sync'], default: 'Auto-sync + self-heal' },
    onOff('driftAlert', 'Drift detection alert', undefined, 'Enabled'),
    onOff('signedCommits', 'Verify signed manifests'),
  ],
  'slo-monitor': [
    { key: 'target', label: 'SLO target', options: ['99.9%', '99.95%', '99.99%'], default: '99.9%' },
    { key: 'burnAlert', label: 'Burn-rate alert', options: ['Multi-window (2% / 5%)', 'Static threshold'], default: 'Multi-window (2% / 5%)' },
    onOff('freezeDeploys', 'Auto-freeze deploys on budget exhaustion'),
  ],
  'dr-failover': [
    { key: 'topology', label: 'DR topology', options: ['Active-active', 'Warm standby', 'Pilot light', 'Backup & restore'], default: 'Warm standby' },
    { key: 'rpo', label: 'RPO', options: ['< 1 min', '15 min', '1 h'], default: '15 min' },
    { key: 'rto', label: 'RTO', options: ['< 1 min', '15 min', '2 h'], default: '15 min' },
    onOff('automated', 'Automated health-checked failover'),
  ],
}

const GENERIC: Record<string, ConfigField[]> = {
  client: [REGION],
  compute: [INSTANCE, onOff('autoscale', 'Autoscaling'), REGION],
  networking: [REGION],
  database: [onOff('backups', 'Backups', undefined, 'Enabled'), onOff('encryption', 'Encryption at rest', undefined, 'Enabled'), REGION],
  messaging: [onOff('dlq', 'Dead-letter queue'), { key: 'delivery', label: 'Delivery', options: ['At-most-once', 'At-least-once'], default: 'At-least-once' }],
  reliability: [REGION],
}

export const fieldsFor = (type: string): ConfigField[] => {
  const t = COMPONENT_MAP[type]?.base ?? type // brand services reuse their base component's settings
  return CONFIG[t] ?? GENERIC[COMPONENT_MAP[type]?.category ?? 'compute'] ?? []
}
export const defaultsFor = (type: string): Record<string, string> => Object.fromEntries(fieldsFor(type).map(f => [f.key, f.default]))
