import type { Chapter, ConceptDiagram, ConceptEdge, ConceptNode, Guide } from './types'
import { CHAPTER_RULES_EXTRA, DIAGRAMS_EXTRA, GUIDE_DIAGRAM_EXTRA } from './diagrams-extra'
import { CHAPTER_RULES_CLOUD, DIAGRAMS_CLOUD, GUIDE_DIAGRAM_CLOUD } from './diagrams-cloud'
import { DIAGRAMS_SECURITY, GUIDE_DIAGRAM_SECURITY } from './diagrams-security'

export type { ConceptDiagram, ConceptEdge, ConceptNode }

/**
 * Read-only concept diagrams for the Learn section. They use the exact same component
 * definitions as the Sandbox palette (generic blocks + real AWS/Azure/GCP/OSS icons),
 * so what a learner reads is what they later drag onto the canvas.
 */

const d = (id: string, title: string, caption: string, nodes: ConceptNode[], edges: ConceptEdge[]): [string, ConceptDiagram] => [id, { id, title, caption, nodes, edges }]

const BASE_DIAGRAMS: Record<string, ConceptDiagram> = Object.fromEntries([
  d('school-notice-path', 'From browser to school notice', 'The browser asks for the page. A running process reads the file and replies.', [
    { id: 'browser', type: 'web-client', col: 0, row: 0, label: 'Student browser' },
    { id: 'process', type: 'app-server', col: 1, row: 0, label: 'Notice server' },
  ], [{ from: 'browser', to: 'process', label: 'request notice' }]),

  d('request-path', 'The life of a request', 'Name lookup, then a load balancer picks a healthy server, which checks a cache before touching the database.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'dns', type: 'dns', col: 1, row: 0 },
    { id: 'lb', type: 'load-balancer', col: 1, row: 1 },
    { id: 'app', type: 'app-server', col: 2, row: 1, label: 'App servers ×3' },
    { id: 'cache', type: 'redis', col: 3, row: 0 },
    { id: 'db', type: 'postgres', col: 3, row: 1 },
  ], [
    { from: 'client', to: 'dns', label: 'resolve' }, { from: 'client', to: 'lb' }, { from: 'lb', to: 'app' },
    { from: 'app', to: 'cache', label: 'read' }, { from: 'app', to: 'db' }, { from: 'cache', to: 'db', label: 'miss' },
  ]),

  d('load-balancing', 'Balancing traffic with health checks', 'The balancer spreads requests across replicas and stops sending traffic to instances that fail their checks.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'dns', type: 'dns', col: 1, row: 0 },
    { id: 'lb', type: 'aws-elb', col: 2, row: 1 },
    { id: 'a', type: 'app-server', col: 3, row: 0, label: 'App A' },
    { id: 'b', type: 'app-server', col: 3, row: 1, label: 'App B' },
    { id: 'c', type: 'app-server', col: 3, row: 2, label: 'App C' },
    { id: 'hc', type: 'health-check', col: 2, row: 2 },
  ], [
    { from: 'client', to: 'dns' }, { from: 'dns', to: 'lb' },
    { from: 'lb', to: 'a' }, { from: 'lb', to: 'b' }, { from: 'lb', to: 'c' }, { from: 'hc', to: 'c', label: 'unhealthy' },
  ]),

  d('sessions', 'Session state outside the server', 'Once more than one server exists, state that lives in process memory makes the user dependent on one machine.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'lb', type: 'load-balancer', col: 1, row: 1 },
    { id: 'a', type: 'app-server', col: 2, row: 0, label: 'App A' },
    { id: 'b', type: 'app-server', col: 2, row: 2, label: 'App B' },
    { id: 'sessions', type: 'session-registry', col: 3, row: 1, label: 'Session store' },
    { id: 'db', type: 'postgres', col: 3, row: 2 },
  ], [
    { from: 'client', to: 'lb' }, { from: 'lb', to: 'a' }, { from: 'lb', to: 'b' },
    { from: 'a', to: 'sessions' }, { from: 'b', to: 'sessions' }, { from: 'sessions', to: 'db' },
  ]),

  d('relational', 'Inside a relational database', 'Indexes answer lookups without scanning; a pooler caps connections; replicas and a warehouse take pressure off the primary.', [
    { id: 'app', type: 'app-server', col: 0, row: 1 },
    { id: 'pool', type: 'connection-pool', col: 1, row: 1 },
    { id: 'db', type: 'aws-rds', col: 2, row: 1, label: 'Primary' },
    { id: 'replica', type: 'read-replica', col: 3, row: 0 },
    { id: 'wh', type: 'data-warehouse', col: 3, row: 2, label: 'Analytics copy' },
  ], [
    { from: 'app', to: 'pool' }, { from: 'pool', to: 'db' }, { from: 'db', to: 'replica', label: 'replicate' },
    { from: 'db', to: 'wh', label: 'CDC / ETL' },
  ]),

  d('replication', 'Read replicas and replication lag', 'Writes go to the primary; reads fan out to replicas. Replicas trail the primary, so read-your-writes needs a deliberate strategy.', [
    { id: 'app', type: 'app-server', col: 0, row: 1 },
    { id: 'primary', type: 'postgres', col: 1, row: 1, label: 'Primary · writes' },
    { id: 'r1', type: 'read-replica', col: 2, row: 0, label: 'Replica A' },
    { id: 'r2', type: 'read-replica', col: 2, row: 2, label: 'Replica B' },
    { id: 'lb', type: 'load-balancer', col: 3, row: 1, label: 'Read router' },
  ], [
    { from: 'app', to: 'primary', label: 'writes' }, { from: 'primary', to: 'r1', label: 'async' },
    { from: 'primary', to: 'r2', label: 'async' }, { from: 'app', to: 'lb', label: 'reads' }, { from: 'lb', to: 'r1' },
  ]),

  d('sharding', 'Sharding by key', 'A router maps each key to one shard. The shard key decides balance: pick one that spreads writes, not one that clusters them.', [
    { id: 'app', type: 'app-server', col: 0, row: 1 },
    { id: 'router', type: 'cell-router', col: 1, row: 1, label: 'Shard router' },
    { id: 's0', type: 'postgres', col: 2, row: 0, label: 'Shard 0' },
    { id: 's1', type: 'postgres', col: 2, row: 1, label: 'Shard 1' },
    { id: 's2', type: 'postgres', col: 2, row: 2, label: 'Shard 2' },
    { id: 'hot', type: 'redis', col: 3, row: 1, label: 'Hot key' },
  ], [
    { from: 'app', to: 'router' }, { from: 'router', to: 's0' }, { from: 'router', to: 's1' },
    { from: 'router', to: 's2' }, { from: 's1', to: 'hot', label: 'saturated' },
  ]),

  d('object-storage', 'Direct uploads and edge downloads', 'The API signs an upload URL so bytes bypass the app servers; downloads come from object storage through a CDN.', [
    { id: 'client', type: 'web-client', col: 0, row: 0 },
    { id: 'upload', type: 'upload-service', col: 1, row: 0 },
    { id: 's3', type: 'aws-s3', col: 2, row: 0, label: 'Object storage' },
    { id: 'app', type: 'app-server', col: 1, row: 2 },
    { id: 'cdn', type: 'aws-cloudfront', col: 2, row: 2 },
  ], [
    { from: 'client', to: 'upload', label: 'ask for URL' }, { from: 'upload', to: 's3', label: 'presign' },
    { from: 'client', to: 's3', label: 'PUT bytes' }, { from: 'client', to: 'cdn', label: 'GET' },
    { from: 'cdn', to: 's3', label: 'origin' }, { from: 'app', to: 's3', label: 'metadata' },
  ]),

  d('cache-aside', 'Cache-aside read path', 'Reads try the cache first. A miss loads from the database and populates the cache; writes update the database and invalidate the key.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'app', type: 'app-server', col: 1, row: 1 },
    { id: 'cache', type: 'redis-oss', col: 2, row: 0, label: 'Cache' },
    { id: 'db', type: 'postgresql', col: 2, row: 2, label: 'Database' },
  ], [
    { from: 'client', to: 'app' }, { from: 'app', to: 'cache', label: 'GET' },
    { from: 'cache', to: 'db', label: 'miss → load' }, { from: 'app', to: 'db', label: 'write' },
    { from: 'app', to: 'cache', label: 'invalidate' },
  ]),

  d('cdn', 'CDN and origin shield', 'The nearest edge answers cacheable requests. On a miss, an origin shield collapses many edge misses into one origin fetch.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'dns', type: 'dns', col: 1, row: 1, label: 'DNS' },
    { id: 'edge', type: 'cloudflare', col: 2, row: 0, label: 'Edge PoP' },
    { id: 'shield', type: 'cdn', col: 3, row: 0, label: 'Origin shield' },
    { id: 'origin', type: 'app-server', col: 3, row: 2, label: 'Origin' },
    { id: 'store', type: 'aws-s3', col: 2, row: 2, label: 'Static assets' },
  ], [
    { from: 'client', to: 'dns' }, { from: 'dns', to: 'edge' }, { from: 'edge', to: 'shield', label: 'miss' },
    { from: 'shield', to: 'origin', label: 'single fetch' }, { from: 'edge', to: 'store' },
  ]),

  d('queue', 'Queue and workers', 'The API writes a job and returns immediately. Workers drain the queue at their own rate; poison jobs go to a dead-letter queue.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'api', type: 'app-server', col: 1, row: 1 },
    { id: 'q', type: 'aws-sqs', col: 2, row: 1, label: 'Job queue' },
    { id: 'w1', type: 'worker', col: 3, row: 0, label: 'Worker A' },
    { id: 'w2', type: 'worker', col: 3, row: 2, label: 'Worker B' },
    { id: 'db', type: 'postgres', col: 4, row: 1 },
    { id: 'dlq', type: 'dlq', col: 3, row: 3 },
  ], [
    { from: 'client', to: 'api' }, { from: 'api', to: 'q', label: 'enqueue' }, { from: 'q', to: 'w1' },
    { from: 'q', to: 'w2' }, { from: 'w1', to: 'db' }, { from: 'w2', to: 'db' }, { from: 'q', to: 'dlq', label: 'poison' },
  ]),

  d('pubsub', 'Publish once, fan out', 'A producer publishes an event; every subscriber gets its own copy and can fail or scale independently.', [
    { id: 'p', type: 'app-server', col: 0, row: 1, label: 'Publisher' },
    { id: 'topic', type: 'aws-sns', col: 1, row: 1, label: 'Topic' },
    { id: 'email', type: 'notification-service', col: 2, row: 0, label: 'Email' },
    { id: 'search', type: 'search-indexer', col: 2, row: 1, label: 'Search index' },
    { id: 'feed', type: 'feed-service', col: 2, row: 2, label: 'Feed' },
    { id: 'dlq', type: 'dlq', col: 3, row: 3 },
  ], [
    { from: 'p', to: 'topic' }, { from: 'topic', to: 'email' }, { from: 'topic', to: 'search' },
    { from: 'topic', to: 'feed' }, { from: 'feed', to: 'dlq' },
  ]),

  d('outbox', 'Transactional outbox', 'The state change and the event are written in one transaction; a relay publishes later, so a crash cannot lose or invent an event.', [
    { id: 'api', type: 'app-server', col: 0, row: 1 },
    { id: 'db', type: 'postgres', col: 1, row: 1, label: 'DB + outbox' },
    { id: 'relay', type: 'worker', col: 2, row: 1, label: 'Outbox relay' },
    { id: 'log', type: 'kafka', col: 3, row: 1, label: 'Event log' },
    { id: 'consumer', type: 'worker', col: 4, row: 1 },
    { id: 'keys', type: 'redis', col: 4, row: 2, label: 'Idempotency keys' },
  ], [
    { from: 'api', to: 'db', label: 'same txn' }, { from: 'db', to: 'relay', label: 'poll' },
    { from: 'relay', to: 'log' }, { from: 'log', to: 'consumer' }, { from: 'consumer', to: 'keys', label: 'dedupe' },
  ]),

  d('api-gateway', 'Gateway and BFF', 'Clients talk to a backend for frontend that shapes responses; the gateway handles auth, quotas and routing to services.', [
    { id: 'web', type: 'web-client', col: 0, row: 0 },
    { id: 'mobile', type: 'mobile-client', col: 0, row: 2 },
    { id: 'bff', type: 'app-server', col: 1, row: 1, label: 'BFF' },
    { id: 'gw', type: 'api-gateway', col: 2, row: 1 },
    { id: 'auth', type: 'auth-service', col: 2, row: 0, label: 'Auth' },
    { id: 'quota', type: 'rate-limiter', col: 2, row: 2, label: 'Quotas' },
    { id: 'orders', type: 'app-server', col: 3, row: 0, label: 'Orders' },
    { id: 'catalog', type: 'app-server', col: 3, row: 2, label: 'Catalog' },
  ], [
    { from: 'web', to: 'bff' }, { from: 'mobile', to: 'bff' }, { from: 'bff', to: 'gw' },
    { from: 'gw', to: 'auth', label: 'verify token' }, { from: 'gw', to: 'quota' }, { from: 'gw', to: 'orders' },
    { from: 'gw', to: 'catalog' },
  ]),

  d('microservices', 'Services own their data', 'Each service owns a schema and talks to others through APIs or events. Shared tables are the boundary leak to avoid.', [
    { id: 'gw', type: 'api-gateway', col: 0, row: 1 },
    { id: 'orders', type: 'app-server', col: 1, row: 0, label: 'Orders' },
    { id: 'pay', type: 'app-server', col: 1, row: 2, label: 'Payments' },
    { id: 'db1', type: 'postgres', col: 2, row: 0, label: 'Orders DB' },
    { id: 'db2', type: 'postgres', col: 2, row: 2, label: 'Payments DB' },
    { id: 'bus', type: 'kafka', col: 2, row: 1, label: 'Event bus' },
  ], [
    { from: 'gw', to: 'orders' }, { from: 'gw', to: 'pay' }, { from: 'orders', to: 'db1' },
    { from: 'pay', to: 'db2' }, { from: 'orders', to: 'bus', label: 'OrderPlaced' }, { from: 'bus', to: 'pay' },
  ]),

  d('consistency', 'Replicas that disagree', 'Asynchronous copies trade freshness for availability. Read models and materialised views hide the reconciliation from users.', [
    { id: 'writer', type: 'app-server', col: 0, row: 1, label: 'Writer' },
    { id: 'primary', type: 'postgres', col: 1, row: 1 },
    { id: 'r1', type: 'read-replica', col: 2, row: 0, label: 'Replica A' },
    { id: 'r2', type: 'read-replica', col: 2, row: 2, label: 'Replica B' },
    { id: 'view', type: 'data-warehouse', col: 3, row: 1, label: 'Read model' },
  ], [
    { from: 'writer', to: 'primary' }, { from: 'primary', to: 'r1', label: 'async' },
    { from: 'primary', to: 'r2', label: 'async' }, { from: 'primary', to: 'view', label: 'events' },
  ]),

  d('reliability', 'Timeouts, retries, breakers', 'A slow dependency is worse than a dead one. Bounded retries with jitter, a breaker to fail fast, and a fallback path keep the caller alive.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'api', type: 'app-server', col: 1, row: 1 },
    { id: 'retry', type: 'retry-policy', col: 2, row: 0 },
    { id: 'cb', type: 'circuit-breaker', col: 2, row: 1 },
    { id: 'dep', type: 'app-server', col: 3, row: 1, label: 'Dependency' },
    { id: 'fallback', type: 'redis', col: 3, row: 2, label: 'Cached fallback' },
  ], [
    { from: 'client', to: 'api' }, { from: 'api', to: 'retry', label: 'backoff + jitter' },
    { from: 'retry', to: 'cb' }, { from: 'cb', to: 'dep', label: 'closed' }, { from: 'cb', to: 'fallback', label: 'open' },
  ]),

  d('autoscaling', 'Scaling on the right signal', 'CPU is a lagging proxy. Queue depth or concurrency per request reacts sooner; warm-up time sets how much headroom you keep.', [
    { id: 'lb', type: 'load-balancer', col: 0, row: 1 },
    { id: 'a1', type: 'app-server', col: 1, row: 0, label: 'Replica A' },
    { id: 'a2', type: 'app-server', col: 1, row: 1, label: 'Replica B' },
    { id: 'a3', type: 'app-server', col: 1, row: 2, label: 'Replica C · new' },
    { id: 'metrics', type: 'metrics-store', col: 2, row: 0, label: 'Queue depth' },
    { id: 'as', type: 'autoscaler', col: 2, row: 2 },
  ], [
    { from: 'lb', to: 'a1' }, { from: 'lb', to: 'a2' }, { from: 'metrics', to: 'as', label: 'signal' },
    { from: 'as', to: 'a3', label: 'scale out' }, { from: 'lb', to: 'a3' },
  ]),

  d('observability', 'Metrics, logs and traces', 'Services emit signals once; the collector fans them out to purpose-built stores, and dashboards join them by trace id.', [
    { id: 's1', type: 'app-server', col: 0, row: 0, label: 'Service A' },
    { id: 's2', type: 'app-server', col: 0, row: 2, label: 'Service B' },
    { id: 'otel', type: 'opentelemetry', col: 1, row: 1 },
    { id: 'prom', type: 'prometheus', col: 2, row: 0 },
    { id: 'loki', type: 'loki', col: 2, row: 1 },
    { id: 'tempo', type: 'tempo', col: 2, row: 2 },
    { id: 'grafana', type: 'grafana', col: 3, row: 1 },
  ], [
    { from: 's1', to: 'otel' }, { from: 's2', to: 'otel' }, { from: 'otel', to: 'prom', label: 'metrics' },
    { from: 'otel', to: 'loki', label: 'logs' }, { from: 'otel', to: 'tempo', label: 'traces' },
    { from: 'prom', to: 'grafana' }, { from: 'loki', to: 'grafana' }, { from: 'tempo', to: 'grafana' },
  ]),

  d('release', 'Build, then release gradually', 'CI produces an immutable artifact; GitOps applies it; traffic shifts to a canary before the rest of the fleet.', [
    { id: 'git', type: 'github', col: 0, row: 0, label: 'Repo' },
    { id: 'ci', type: 'github-actions', col: 1, row: 0, label: 'CI' },
    { id: 'reg', type: 'harbor', col: 2, row: 0, label: 'Image registry' },
    { id: 'argo', type: 'argocd', col: 2, row: 2, label: 'GitOps' },
    { id: 'k8s', type: 'k8s', col: 3, row: 1 },
    { id: 'canary', type: 'app-server', col: 4, row: 0, label: 'Canary 5%' },
    { id: 'stable', type: 'app-server', col: 4, row: 2, label: 'Stable 95%' },
  ], [
    { from: 'git', to: 'ci' }, { from: 'ci', to: 'reg', label: 'build' }, { from: 'ci', to: 'argo', label: 'manifest' },
    { from: 'argo', to: 'k8s' }, { from: 'k8s', to: 'canary' }, { from: 'k8s', to: 'stable' },
  ]),

  d('cost', 'Where the bill comes from', 'Egress and idle capacity dominate. Cache at the edge, tier cold data, and match purchase options to steady versus bursty load.', [
    { id: 'cdn', type: 'aws-cloudfront', col: 0, row: 0, label: 'Edge cache' },
    { id: 's3', type: 'aws-s3', col: 1, row: 0, label: 'Lifecycle tiers' },
    { id: 'spot', type: 'app-server', col: 1, row: 2, label: 'Spot workers' },
    { id: 'db', type: 'aws-aurora', col: 2, row: 1 },
    { id: 'cw', type: 'aws-cloudwatch', col: 3, row: 0, label: 'Cost metrics' },
  ], [
    { from: 'cdn', to: 's3', label: 'fewer reads' }, { from: 'spot', to: 's3', label: 'batch output' },
    { from: 's3', to: 'db', label: 'aggregates' }, { from: 'db', to: 'cw', label: 'usage' },
  ]),

  d('interview-design', 'A reference design answer', 'The shape of a strong interview answer: edge, entry, stateless compute, cache, durable store, async work, and observability.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'dns', type: 'dns', col: 1, row: 0 },
    { id: 'cdn', type: 'cdn', col: 1, row: 2 },
    { id: 'lb', type: 'load-balancer', col: 2, row: 1 },
    { id: 'api', type: 'app-server', col: 3, row: 1 },
    { id: 'cache', type: 'redis', col: 4, row: 0 },
    { id: 'db', type: 'postgres', col: 4, row: 2 },
    { id: 'q', type: 'queue', col: 3, row: 3 },
    { id: 'worker', type: 'worker', col: 4, row: 3 },
  ], [
    { from: 'client', to: 'dns' }, { from: 'client', to: 'cdn', label: 'static' }, { from: 'dns', to: 'lb' },
    { from: 'lb', to: 'api' }, { from: 'api', to: 'cache' }, { from: 'api', to: 'db' },
    { from: 'api', to: 'q', label: 'async' }, { from: 'q', to: 'worker' },
  ]),

  d('ml-lifecycle', 'The ML lifecycle', 'Data trains a model, the registry gates it, serving uses it. The same feature definitions must feed training and serving.', [
    { id: 'data', type: 'dataset-store', col: 0, row: 0 },
    { id: 'train', type: 'training-job', col: 1, row: 0 },
    { id: 'reg', type: 'model-registry', col: 2, row: 0 },
    { id: 'serve', type: 'model-server', col: 3, row: 0 },
    { id: 'client', type: 'web-client', col: 4, row: 0 },
    { id: 'features', type: 'feature-store', col: 1, row: 2 },
    { id: 'eval', type: 'eval-harness', col: 2, row: 2 },
    { id: 'monitor', type: 'metrics-store', col: 3, row: 2 },
  ], [
    { from: 'data', to: 'train' }, { from: 'train', to: 'reg' }, { from: 'reg', to: 'serve' },
    { from: 'client', to: 'serve' }, { from: 'features', to: 'train', label: 'train features' },
    { from: 'features', to: 'serve', label: 'online lookup' }, { from: 'serve', to: 'monitor', label: 'predictions' },
    { from: 'monitor', to: 'eval' },
  ]),

  d('labeling', 'Collecting and labelling data', 'Events land in raw storage, flow to a labelling queue, and come back as a versioned dataset. Active learning picks the next samples.', [
    { id: 'client', type: 'mobile-client', col: 0, row: 0 },
    { id: 'collector', type: 'telemetry-collector', col: 1, row: 0, label: 'Event collector' },
    { id: 'raw', type: 'dataset-store', col: 2, row: 0, label: 'Raw events' },
    { id: 'queue', type: 'labeling-queue', col: 3, row: 0 },
    { id: 'labelers', type: 'labeling-tool', col: 4, row: 0, label: 'Labelers' },
    { id: 'clean', type: 'dataset-store', col: 4, row: 2, label: 'Versioned dataset' },
  ], [
    { from: 'client', to: 'collector' }, { from: 'collector', to: 'raw' }, { from: 'raw', to: 'queue' },
    { from: 'queue', to: 'labelers' }, { from: 'labelers', to: 'clean' }, { from: 'clean', to: 'raw', label: 'next batch' },
  ]),

  d('pipeline', 'An idempotent data pipeline', 'A scheduler triggers transforms; validation gates promote clean partitions and send rejects back for a fix.', [
    { id: 'raw', type: 'aws-s3', col: 0, row: 1, label: 'Raw files' },
    { id: 'sched', type: 'job-scheduler', col: 1, row: 1 },
    { id: 'transform', type: 'aws-glue', col: 2, row: 0, label: 'Transform' },
    { id: 'validate', type: 'data-validator', col: 2, row: 2 },
    { id: 'wh', type: 'gcp-bigquery', col: 3, row: 1, label: 'Warehouse' },
    { id: 'features', type: 'feature-store', col: 3, row: 2 },
  ], [
    { from: 'raw', to: 'sched', label: 'arrival' }, { from: 'sched', to: 'transform' },
    { from: 'transform', to: 'validate' }, { from: 'validate', to: 'wh', label: 'pass' },
    { from: 'validate', to: 'transform', label: 'reject' }, { from: 'wh', to: 'features' },
  ]),

  d('feature-store', 'One feature definition, two stores', 'The offline store builds point-in-time training sets; the online store answers lookups in milliseconds at serving time.', [
    { id: 'events', type: 'stream-processor', col: 0, row: 0, label: 'Event stream' },
    { id: 'fs', type: 'feature-store', col: 1, row: 1 },
    { id: 'offline', type: 'dataset-store', col: 2, row: 0, label: 'Offline store' },
    { id: 'online', type: 'redis', col: 2, row: 2, label: 'Online store' },
    { id: 'train', type: 'training-job', col: 3, row: 0 },
    { id: 'serve', type: 'model-server', col: 3, row: 2 },
  ], [
    { from: 'events', to: 'fs' }, { from: 'fs', to: 'offline' }, { from: 'fs', to: 'online' },
    { from: 'offline', to: 'train', label: 'point-in-time' }, { from: 'online', to: 'serve', label: 'p99 < 10ms' },
    { from: 'train', to: 'serve' },
  ]),

  d('training', 'Training infrastructure', 'GPUs are expensive and idle GPUs are the worst outcome. Keep the input pipeline fed and checkpoint so a failure is recoverable.', [
    { id: 'data', type: 'dataset-store', col: 0, row: 1 },
    { id: 'train', type: 'training-job', col: 1, row: 1, label: 'GPU workers' },
    { id: 'ckpt', type: 'object-storage', col: 2, row: 0, label: 'Checkpoints' },
    { id: 'reg', type: 'model-registry', col: 2, row: 2 },
    { id: 'tracker', type: 'experiment-tracker', col: 3, row: 0 },
    { id: 'eval', type: 'eval-harness', col: 3, row: 2 },
  ], [
    { from: 'data', to: 'train' }, { from: 'train', to: 'ckpt', label: 'every N steps' },
    { from: 'ckpt', to: 'train', label: 'resume' }, { from: 'train', to: 'tracker', label: 'metrics' },
    { from: 'train', to: 'eval' }, { from: 'eval', to: 'reg', label: 'gate' },
  ]),

  d('experiments', 'Tracking runs', 'Every run records params, data version and metrics. Comparing runs is only fair when everything else is pinned.', [
    { id: 'train', type: 'training-job', col: 0, row: 1 },
    { id: 'tracker', type: 'experiment-tracker', col: 1, row: 1 },
    { id: 'store', type: 'dataset-store', col: 2, row: 0, label: 'Params + metrics' },
    { id: 'reg', type: 'model-registry', col: 2, row: 2 },
    { id: 'eval', type: 'eval-harness', col: 3, row: 1 },
  ], [
    { from: 'train', to: 'tracker', label: 'log run' }, { from: 'tracker', to: 'store' },
    { from: 'tracker', to: 'eval', label: 'compare' }, { from: 'eval', to: 'reg', label: 'promote' },
  ]),

  d('evaluation', 'Ship gates', 'A model only reaches production after passing a golden set and slice checks. Failing the gate sends it back, not forward.', [
    { id: 'golden', type: 'dataset-store', col: 0, row: 0, label: 'Golden set' },
    { id: 'model', type: 'model-server', col: 0, row: 2, label: 'Candidate' },
    { id: 'harness', type: 'eval-harness', col: 1, row: 1 },
    { id: 'gate', type: 'model-registry', col: 2, row: 1, label: 'Ship gate' },
    { id: 'prod', type: 'model-server', col: 3, row: 1, label: 'Production' },
    { id: 'monitor', type: 'metrics-store', col: 3, row: 2, label: 'Live metrics' },
  ], [
    { from: 'golden', to: 'harness' }, { from: 'model', to: 'harness', label: 'predictions' },
    { from: 'harness', to: 'gate', label: 'score' }, { from: 'gate', to: 'prod', label: 'pass' },
    { from: 'prod', to: 'monitor' }, { from: 'monitor', to: 'gate', label: 'drift alarm' },
  ]),

  d('registry', 'Promotion and rollback', 'The registry is the source of truth for which artifact is live. Promotion is a pointer change; rollback is the same change in reverse.', [
    { id: 'train', type: 'training-job', col: 0, row: 0 },
    { id: 'reg', type: 'model-registry', col: 1, row: 1 },
    { id: 'staging', type: 'model-server', col: 2, row: 0, label: 'Staging' },
    { id: 'canary', type: 'model-server', col: 2, row: 2, label: 'Canary' },
    { id: 'prod', type: 'model-server', col: 3, row: 1, label: 'Production' },
    { id: 'metrics', type: 'metrics-store', col: 3, row: 0 },
  ], [
    { from: 'train', to: 'reg', label: 'artifact' }, { from: 'reg', to: 'staging' }, { from: 'reg', to: 'canary' },
    { from: 'canary', to: 'metrics', label: 'compare' }, { from: 'metrics', to: 'prod', label: 'promote' },
    { from: 'reg', to: 'prod', label: 'rollback' },
  ]),

  d('batch-inference', 'Batch scoring', 'Score the whole dataset offline, publish atomically, and let the online path read the latest complete snapshot.', [
    { id: 'wh', type: 'gcp-bigquery', col: 0, row: 0, label: 'Warehouse' },
    { id: 'job', type: 'batch-job', col: 1, row: 1, label: 'Scoring job' },
    { id: 'out', type: 'aws-s3', col: 2, row: 0, label: 'Predictions' },
    { id: 'cache', type: 'redis', col: 3, row: 1, label: 'Serving cache' },
    { id: 'api', type: 'app-server', col: 4, row: 1 },
    { id: 'metrics', type: 'metrics-store', col: 3, row: 2, label: 'Staleness' },
  ], [
    { from: 'wh', to: 'job', label: 'nightly' }, { from: 'job', to: 'out' }, { from: 'out', to: 'cache', label: 'atomic swap' },
    { from: 'cache', to: 'api' }, { from: 'out', to: 'metrics', label: 'age' },
  ]),

  d('online-inference', 'The online inference path', 'The latency budget is shared: network, feature lookup, model compute, post-processing. Each hop needs a timeout and a fallback.', [
    { id: 'client', type: 'web-client', col: 0, row: 0 },
    { id: 'api', type: 'app-server', col: 1, row: 1 },
    { id: 'fs', type: 'feature-store', col: 2, row: 0 },
    { id: 'model', type: 'model-server', col: 3, row: 1 },
    { id: 'fallback', type: 'redis', col: 3, row: 2, label: 'Cached score' },
    { id: 'metrics', type: 'metrics-store', col: 4, row: 1 },
  ], [
    { from: 'client', to: 'api' }, { from: 'api', to: 'fs', label: 'features' }, { from: 'fs', to: 'model' },
    { from: 'api', to: 'model' }, { from: 'model', to: 'fallback', label: 'timeout' },
    { from: 'model', to: 'metrics', label: 'p99' },
  ]),

  d('rag', 'RAG: ingest, retrieve, ground', 'Documents are chunked and embedded offline; at query time the same embedding model retrieves candidates, a reranker narrows them, and the LLM answers with citations.', [
    { id: 'docs', type: 'aws-s3', col: 0, row: 0, label: 'Documents' },
    { id: 'chunk', type: 'chunking-service', col: 1, row: 0 },
    { id: 'embed', type: 'embedding-service', col: 2, row: 0, label: 'Embedding' },
    { id: 'vdb', type: 'vector-db', col: 3, row: 0 },
    { id: 'query', type: 'web-client', col: 0, row: 2 },
    { id: 'gateway', type: 'llm-gateway', col: 1, row: 2 },
    { id: 'search', type: 'vector-db', col: 2, row: 2, label: 'Vector search' },
    { id: 'rerank', type: 'reranker', col: 3, row: 2 },
    { id: 'llm', type: 'llm', col: 4, row: 2, label: 'LLM' },
  ], [
    { from: 'docs', to: 'chunk' }, { from: 'chunk', to: 'embed' }, { from: 'embed', to: 'vdb', label: 'upsert' },
    { from: 'query', to: 'gateway' }, { from: 'gateway', to: 'search' }, { from: 'search', to: 'vdb', label: 'top-k' },
    { from: 'search', to: 'rerank' }, { from: 'rerank', to: 'llm', label: 'context' }, { from: 'llm', to: 'gateway', label: 'cited answer', route: 'below' },
  ]),

  d('llm-serving', 'Routing and caching prompts', 'Prefill is compute-bound, decode is memory-bound. Route easy prompts to small models and cache repeated prefixes.', [
    { id: 'client', type: 'web-client', col: 0, row: 1 },
    { id: 'gateway', type: 'llm-gateway', col: 1, row: 1 },
    { id: 'cache', type: 'redis', col: 2, row: 0, label: 'Prompt cache' },
    { id: 'router', type: 'llm-router', col: 2, row: 1 },
    { id: 'small', type: 'llm', col: 3, row: 0, label: 'Small model' },
    { id: 'large', type: 'llm', col: 3, row: 2, label: 'Large model' },
    { id: 'metrics', type: 'metrics-store', col: 4, row: 1, label: 'Tokens / cost' },
  ], [
    { from: 'client', to: 'gateway' }, { from: 'gateway', to: 'cache', label: 'prefix hit' },
    { from: 'gateway', to: 'router' }, { from: 'router', to: 'small', label: 'simple' },
    { from: 'router', to: 'large', label: 'hard' }, { from: 'small', to: 'metrics' }, { from: 'large', to: 'metrics' },
  ]),

  d('quality-gates', 'LLM quality gates', 'Golden sets run in CI for every prompt change; runtime guardrails catch what the eval set missed.', [
    { id: 'user', type: 'web-client', col: 0, row: 0 },
    { id: 'llm', type: 'llm', col: 1, row: 0 },
    { id: 'guard', type: 'circuit-breaker', col: 2, row: 0, label: 'Runtime guardrail' },
    { id: 'reply', type: 'web-client', col: 3, row: 0, label: 'User sees answer' },
    { id: 'golden', type: 'dataset-store', col: 0, row: 2, label: 'Golden set' },
    { id: 'eval', type: 'eval-harness', col: 1, row: 2 },
    { id: 'ci', type: 'github-actions', col: 2, row: 2, label: 'CI gate' },
    { id: 'version', type: 'model-registry', col: 3, row: 2, label: 'Prompt version' },
  ], [
    { from: 'user', to: 'llm' }, { from: 'llm', to: 'guard' }, { from: 'guard', to: 'reply' },
    { from: 'golden', to: 'eval' }, { from: 'llm', to: 'eval', label: 'samples' },
    { from: 'eval', to: 'ci', label: 'regression' }, { from: 'ci', to: 'version', label: 'block / pass' },
  ]),

  d('agents', 'An agent with a budget', 'The model plans, tools act, and high-risk actions wait for a human. Every tool must be idempotent because the loop can retry.', [
    { id: 'user', type: 'web-client', col: 0, row: 1 },
    { id: 'agent', type: 'agent-runtime', col: 1, row: 1 },
    { id: 'llm', type: 'llm', col: 2, row: 0, label: 'LLM' },
    { id: 'tools', type: 'app-server', col: 2, row: 2, label: 'Tool APIs' },
    { id: 'approve', type: 'auth-service', col: 3, row: 0, label: 'Human approval' },
    { id: 'db', type: 'postgres', col: 3, row: 2 },
    { id: 'audit', type: 'audit-log', col: 4, row: 1, label: 'Audit trail' },
  ], [
    { from: 'user', to: 'agent' }, { from: 'agent', to: 'llm', label: 'plan' }, { from: 'llm', to: 'agent', label: 'tool call' },
    { from: 'agent', to: 'tools' }, { from: 'tools', to: 'db' }, { from: 'agent', to: 'approve', label: 'high risk' },
    { from: 'agent', to: 'audit' },
  ]),
])

export const DIAGRAMS: Record<string, ConceptDiagram> = {
  ...BASE_DIAGRAMS,
  ...DIAGRAMS_EXTRA,
  ...DIAGRAMS_CLOUD,
  ...DIAGRAMS_SECURITY,
}

/** One anchor diagram per guide: the mental model a reader should leave with. */
const BASE_GUIDE_DIAGRAM: Record<string, string> = {
  'systems-foundations': 'school-notice-path',
  'servers-compute': 'request-path',
  'load-balancing': 'load-balancing',
  'app-state-sessions': 'sessions',
  'relational-databases': 'relational',
  'db-scaling-replication': 'replication',
  'partitioning-sharding': 'sharding',
  'object-storage': 'object-storage',
  caching: 'cache-aside',
  'cdn-edge': 'cdn',
  queues: 'queue',
  'pubsub-events': 'pubsub',
  'idempotency-ordering': 'outbox',
  'apis-communication': 'api-gateway',
  microservices: 'microservices',
  consistency: 'consistency',
  'reliability-patterns': 'reliability',
  autoscaling: 'autoscaling',
  observability: 'observability',
  'deployment-release': 'release',
  'cost-optimization': 'cost',
  'expert-interview-playbook': 'interview-design',
  'ml-fundamentals': 'ml-lifecycle',
  'data-collection-labeling': 'labeling',
  'data-pipelines': 'pipeline',
  'feature-engineering': 'feature-store',
  'training-infra': 'training',
  'experiment-tracking': 'experiments',
  'model-evaluation': 'evaluation',
  'model-registry': 'registry',
  'batch-inference': 'batch-inference',
  'online-inference': 'online-inference',
  'rag-foundations': 'rag',
  'llm-serving-cost': 'llm-serving',
  'llm-quality-gates': 'quality-gates',
  'llm-agents': 'agents',
}

export const GUIDE_DIAGRAM: Record<string, string> = {
  ...BASE_GUIDE_DIAGRAM,
  ...GUIDE_DIAGRAM_EXTRA,
  ...GUIDE_DIAGRAM_CLOUD,
  ...GUIDE_DIAGRAM_SECURITY,
}

/**
 * Chapter-level picks, scoped to the guide they belong to, so a word like "token"
 * means a session token in one guide and an LLM token in another.
 * A chapter with no matching rule uses the guide's anchor diagram.
 */
const CHAPTER_RULES: Record<string, { test: RegExp; id: string }[]> = {
  'servers-compute': [{ test: /capacity planning|headroom/i, id: 'autoscaling' }],
  caching: [{ test: /multi-layer/i, id: 'cdn' }],
  'pubsub-events': [{ test: /poison|dead/i, id: 'queue' }],
  consistency: [{ test: /copies that disagree|guarantees users notice/i, id: 'replication' }],
  'ml-fundamentals': [{ test: /feature store/i, id: 'feature-store' }, { test: /batch vs online/i, id: 'batch-inference' }],
  'data-pipelines': [{ test: /idempotent/i, id: 'outbox' }],
  'model-registry': [{ test: /rollback/i, id: 'release' }],
  'online-inference': [{ test: /timeout|fallback/i, id: 'reliability' }],
  'rag-foundations': [{ test: /permission/i, id: 'api-gateway' }],
  'llm-agents': [{ test: /idempotent/i, id: 'outbox' }],
}

export function guideDiagram(slug: string): ConceptDiagram | undefined {
  const id = GUIDE_DIAGRAM[slug]
  return id ? DIAGRAMS[id] : undefined
}

/** Pick a chapter diagram by title, falling back to the guide's anchor diagram. */
export function chapterDiagram(guide: Guide, chapter: Chapter): ConceptDiagram | undefined {
  const text = `${chapter.title} ${chapter.summary}`
  const rules = CHAPTER_RULES[guide.slug] ?? CHAPTER_RULES_EXTRA[guide.slug] ?? CHAPTER_RULES_CLOUD[guide.slug] ?? []
  for (const rule of rules) if (rule.test.test(text)) return DIAGRAMS[rule.id]
  return guideDiagram(guide.slug)
}

/** Compact strip of the first nodes: used on guide cards. */
export function diagramHeadline(diagram?: ConceptDiagram) {
  return diagram?.nodes.slice(0, 4).map(n => n.type) ?? []
}
