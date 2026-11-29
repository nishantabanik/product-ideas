import type { CaseStudy } from './types'

/**
 * Production architecture breakdowns. `layers` is the annotated view used by the
 * detail page; `nodes`/`edges` seed the canvas when a reader opens the design in
 * the Sandbox.
 */
export const CASE_STUDIES: CaseStudy[] = [
  {
    id: 'uber',
    slug: 'uber-dispatch',
    company: 'Uber',
    title: 'Uber Real-Time Geo-Dispatch and Pricing',
    summary: 'How Uber matches millions of concurrent riders and drivers globally using H3 hexagonal spatial indexing, Ringpop consistent hashing, and streaming surge pricing.',
    scaleMetrics: [
      { label: 'Rides', value: '>20M rides/day' },
      { label: 'Match latency', value: '<100 ms p99' },
      { label: 'Location updates', value: '1M+ GPS events/sec' },
    ],
    layers: [
      { id: 'edge', name: 'Edge & Dispatch', components: ['client', 'load-balancer', 'app-server'], summary: 'Rider and driver apps hit geo-routed dispatch nodes sharded by city.' },
      { id: 'geo', name: 'Geospatial State', components: ['cache', 'redis'], summary: 'In-memory H3 cell index answers nearby-driver queries in single-digit milliseconds.' },
      { id: 'stream', name: 'Streaming Supply/Demand', components: ['kafka', 'stream-processor'], summary: 'Kafka + Flink recompute supply/demand ratios per H3 cell every 10 seconds for surge pricing.' },
    ],
    tradeoffs: [
      'In-memory driver location state favours sub-100 ms dispatch over strong durability; GPS pings are ephemeral.',
      'City-level sharding isolates blast radius but complicates cross-border metro trips.',
    ],
    failureModes: [
      'A hot city shard saturates its dispatch node during a concert or storm surge.',
      'GPS ingest backs up, so the geo index serves stale driver positions and matches degrade.',
    ],
    promptQuestion: 'How would you redesign dispatch so a single mega-city surge cannot degrade matching in neighbouring cities?',
    modelAnswer: 'Split each metro into independently sharded H3 cells with a global routing layer that only crosses shards for trips near a boundary. Add per-shard admission control and shed low-priority location pings before dispatch RPCs, so a surge degrades pricing freshness instead of match latency.',
    relatedGuideSlugs: ['caching', 'pubsub-events', 'partitioning-sharding'],
    relatedProblemIds: ['SSA0001', 'SSA0107', 'SSA0114'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200, label: 'Rider / Driver App' },
      { id: 'lb', type: 'load-balancer', x: 240, y: 200 },
      { id: 'gw', type: 'app-server', x: 440, y: 200, label: 'DISCO Dispatch' },
      { id: 'cache', type: 'cache', x: 640, y: 120, label: 'H3 Geo Index' },
      { id: 'sp', type: 'stream-processor', x: 640, y: 280, label: 'Surge Pricing' },
    ],
    edges: [['c1', 'lb'], ['lb', 'gw'], ['gw', 'cache'], ['gw', 'sp']],
  },
  {
    id: 'netflix',
    slug: 'netflix-streaming',
    company: 'Netflix',
    title: 'Netflix Global Video Streaming and Open Connect',
    summary: 'How Netflix delivers 15% of global internet downstream traffic with sub-second playback start using AWS control plane + custom Open Connect CDN appliances.',
    scaleMetrics: [
      { label: 'Subscribers', value: '260M+' },
      { label: 'Peak egress', value: '100+ Tbps' },
      { label: 'Control plane', value: '99.99% availability' },
    ],
    layers: [
      { id: 'player', name: 'Playback Edge', components: ['client', 'cdn'], summary: 'Players fetch video segments from Open Connect appliances embedded inside ISP networks.' },
      { id: 'control', name: 'AWS Control Plane', components: ['app-server', 'database'], summary: 'Zuul, Eureka, Cassandra and EVCache run active-active across AWS regions.' },
      { id: 'origin', name: 'Encoding & Origin', components: ['object-storage', 'job-scheduler'], summary: 'Per-title encodes land in S3 and are pre-positioned to OCAs overnight.' },
    ],
    tradeoffs: [
      'Splitting control plane (cloud) from data plane (ISP edge) avoids cloud egress fees at petabyte scale.',
      'Pre-positioning popular catalog overnight trades storage at the edge for zero-latency cache hits.',
    ],
    failureModes: [
      'An OCA disk fails and a region loses its hottest title just before prime time.',
      'A control-plane region partition leaves players unable to refresh licences.',
    ],
    promptQuestion: 'What would you change to keep playback working when the AWS control plane is partially unavailable?',
    modelAnswer: 'Cache signed playback manifests and licences at the edge with a short grace window, so players can start or continue a title without a control-plane round trip. Keep recommendation and telemetry writes asynchronous so the data plane never blocks on AWS.',
    relatedGuideSlugs: ['caching', 'cdn-edge', 'multi-region-disaster-recovery'],
    relatedProblemIds: ['SSA0010', 'SSA0114'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200, label: 'TV / Mobile Player' },
      { id: 'cdn', type: 'cdn', x: 260, y: 120, label: 'Open Connect OCA' },
      { id: 'api', type: 'app-server', x: 260, y: 280, label: 'AWS Control Plane' },
      { id: 's3', type: 'object-storage', x: 500, y: 120, label: 'Encoded Masters' },
      { id: 'db', type: 'database', x: 500, y: 280, label: 'Cassandra Multi-Region' },
    ],
    edges: [['c1', 'cdn'], ['c1', 'api'], ['s3', 'cdn'], ['api', 'db']],
  },
  {
    id: 'discord',
    slug: 'discord-chat',
    company: 'Discord',
    title: 'Discord Trillion-Message Storage and Real-Time Presence',
    summary: 'How Discord migrated from MongoDB to Cassandra and then to ScyllaDB with Rust data services to store trillions of messages with predictable p99 latency.',
    scaleMetrics: [
      { label: 'Messages stored', value: 'Trillions' },
      { label: 'Concurrent users', value: 'Millions' },
      { label: 'Message read', value: '<20 ms p99' },
    ],
    layers: [
      { id: 'gateway', name: 'Realtime Gateway', components: ['client', 'app-server'], summary: 'Elixir Gateway processes hold millions of stateful WebSocket connections.' },
      { id: 'data', name: 'Rust Data Services', components: ['app-server', 'cache'], summary: 'Request coalescing collapses hot-channel reads before they reach the database.' },
      { id: 'store', name: 'Message Store', components: ['database', 'object-storage'], summary: 'ScyllaDB partitions messages by channel and 10-day bucket; attachments live in object storage.' },
    ],
    tradeoffs: [
      'Partitioning by (channel_id, 10-day bucket) bounds partition size but requires multi-bucket scans for old history.',
      'Request coalescing adds a few milliseconds of batching in exchange for 10× lower database load on viral servers.',
    ],
    failureModes: [
      'A single mega-guild creates a hot partition that saturates one ScyllaDB shard.',
      'A gateway node restarts and millions of clients reconnect in a thundering herd.',
    ],
    promptQuestion: 'How would you detect and split a hot message partition before it takes down a shard?',
    modelAnswer: 'Track per-partition read/write rate and p99 in the data service, and split a channel bucket early when it crosses a threshold. Move old buckets to colder storage and add reconnect jitter plus gateway admission control so a restart cannot stampede the store.',
    relatedGuideSlugs: ['partitioning-sharding', 'caching', 'queues'],
    relatedProblemIds: ['SSA0107', 'SSA0109'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200 },
      { id: 'gw', type: 'app-server', x: 240, y: 200, label: 'Elixir Gateway' },
      { id: 'ds', type: 'app-server', x: 460, y: 200, label: 'Rust Data Service' },
      { id: 'db', type: 'database', x: 680, y: 200, label: 'ScyllaDB Cluster' },
    ],
    edges: [['c1', 'gw'], ['gw', 'ds'], ['ds', 'db']],
  },
  {
    id: 'stripe',
    slug: 'stripe-payments',
    company: 'Stripe',
    title: 'Stripe Idempotent Payment Ledger and API Reliability',
    summary: 'How Stripe processes hundreds of billions of dollars annually with zero double-charges using idempotency keys, an immutable double-entry ledger, and load shedding.',
    scaleMetrics: [
      { label: 'API uptime', value: '99.999%' },
      { label: 'Double charges', value: 'Zero by design' },
      { label: 'Peak throughput', value: '1000s TPS' },
    ],
    layers: [
      { id: 'api', name: 'Idempotent API', components: ['client', 'load-balancer', 'app-server'], summary: 'Every mutating request carries a client Idempotency-Key stored with its response.' },
      { id: 'ledger', name: 'Double-Entry Ledger', components: ['database', 'queue'], summary: 'Immutable debit/credit rows are appended in one serialisable transaction.' },
      { id: 'protect', name: 'Protection & Shedding', components: ['cache', 'metrics-store'], summary: 'Priority tiers shed analytics before charges; idempotency cache absorbs retries.' },
    ],
    tradeoffs: [
      'Strict serialisable ledger checks add write latency in exchange for financial correctness.',
      'Aggressive load shedding drops non-critical reads early to protect payment capture.',
    ],
    failureModes: [
      'A client retries a timed-out charge and the idempotency record is lost, risking a double charge.',
      'A ledger write succeeds but the response is lost, leaving the client unsure of the outcome.',
    ],
    promptQuestion: 'How do you make a charge retry safe when the first request timed out after committing?',
    modelAnswer: 'Store the idempotency key, request hash and final response in the same transaction as the ledger write. On retry, return the stored response for a matching hash and reject a different payload with a conflict, so a lost response can never become a second charge.',
    relatedGuideSlugs: ['idempotency-ordering', 'consistency', 'reliability-patterns'],
    relatedProblemIds: ['SSA0108', 'SSA0113'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200 },
      { id: 'lb', type: 'load-balancer', x: 240, y: 200 },
      { id: 'api', type: 'app-server', x: 440, y: 200, label: 'Idempotent API' },
      { id: 'cache', type: 'cache', x: 640, y: 120, label: 'Idempotency Keys' },
      { id: 'db', type: 'database', x: 640, y: 280, label: 'Double-Entry Ledger' },
    ],
    edges: [['c1', 'lb'], ['lb', 'api'], ['api', 'cache'], ['api', 'db']],
  },
  {
    id: 'twitter-x',
    slug: 'twitter-x-timeline',
    company: 'Twitter / X',
    title: 'Twitter / X Hybrid Home Timeline Fan-Out',
    summary: 'How Twitter serves 500M+ daily tweets using a hybrid push/pull fan-out architecture that avoids celebrity write amplification.',
    scaleMetrics: [
      { label: 'Tweets', value: '500M+/day' },
      { label: 'Timeline load', value: '<200 ms' },
      { label: 'Read QPS', value: '300K+' },
    ],
    layers: [
      { id: 'write', name: 'Write Path', components: ['client', 'app-server', 'queue'], summary: 'New tweets enter a fan-out queue that pushes into follower timelines.' },
      { id: 'timeline', name: 'Timeline Cache', components: ['cache', 'redis'], summary: 'Redis lists hold pre-materialised timelines for normal accounts.' },
      { id: 'read', name: 'Read & Rank', components: ['app-server', 'llm'], summary: 'Celebrity tweets are merged at read time, then a ranking model orders candidates.' },
    ],
    tradeoffs: [
      'Pre-materialising timelines in Redis consumes huge RAM for instant reads.',
      'Hybrid threshold tuning is required as user follower graphs skew.',
    ],
    failureModes: [
      'A celebrity with 100M followers triggers write amplification if fan-out is not skipped.',
      'A cold user returns after months and their timeline cache has been evicted.',
    ],
    promptQuestion: 'Where would you move cold timelines to cut Redis cost without hurting p99 for active users?',
    modelAnswer: 'Keep active-user timelines in Redis and spill timelines idle for about a week to an SSD-backed KV store, rebuilding on first read. Rank and merge celebrity tweets at read time so the write path stays bounded regardless of follower count.',
    relatedGuideSlugs: ['caching', 'pubsub-events', 'partitioning-sharding'],
    relatedProblemIds: ['SSA0106', 'ML0044'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200 },
      { id: 'api', type: 'app-server', x: 240, y: 200, label: 'Timeline Service' },
      { id: 'q', type: 'queue', x: 440, y: 120, label: 'Fan-out Queue' },
      { id: 'cache', type: 'cache', x: 440, y: 280, label: 'Redis Timelines' },
    ],
    edges: [['c1', 'api'], ['api', 'q'], ['q', 'cache'], ['api', 'cache']],
  },
  {
    id: 'whatsapp',
    slug: 'whatsapp-messaging',
    company: 'WhatsApp',
    title: 'WhatsApp E2EE Messaging at 100B Messages/Day',
    summary: 'How WhatsApp achieves massive per-node concurrency with Erlang/BEAM, Signal E2EE protocol, and ephemeral store-and-forward queues.',
    scaleMetrics: [
      { label: 'Messages', value: '100B+/day' },
      { label: 'Connections/node', value: '2M+' },
      { label: 'Server plaintext', value: 'Zero' },
    ],
    layers: [
      { id: 'edge', name: 'Erlang Edge', components: ['client', 'app-server'], summary: 'BEAM actors hold millions of persistent Noise-protocol sockets per node.' },
      { id: 'delivery', name: 'Store & Forward', components: ['queue', 'redis'], summary: 'Encrypted messages wait in ephemeral queues only until the recipient ACKs.' },
      { id: 'media', name: 'Encrypted Media', components: ['object-storage', 'cdn'], summary: 'Media is uploaded separately; the message carries a URL and decryption key.' },
    ],
    tradeoffs: [
      'E2EE prevents server-side full-text search and requires client-side key backups.',
      'Store-and-delete minimises storage cost but complicates multi-device history sync.',
    ],
    failureModes: [
      'A recipient stays offline for weeks and the undelivered queue grows unbounded.',
      'A device loses its key material and cannot decrypt backed-up history.',
    ],
    promptQuestion: 'How would you bound undelivered storage without dropping messages users expect to receive?',
    modelAnswer: 'Expire undelivered ciphertext after a defined window and notify the sender, while keeping a small per-device receipt. Move long-lived media to encrypted object storage with a retention policy, so queues hold only recent delivery state.',
    relatedGuideSlugs: ['queues', 'reliability-patterns', 'object-storage'],
    relatedProblemIds: ['SSA0106', 'SSA0108'],
    nodes: [
      { id: 'c1', type: 'client', x: 40, y: 200 },
      { id: 'gw', type: 'app-server', x: 240, y: 200, label: 'Erlang Edge Node' },
      { id: 'q', type: 'queue', x: 460, y: 140, label: 'Undelivered Queue' },
      { id: 's3', type: 'object-storage', x: 460, y: 280, label: 'Encrypted Media' },
    ],
    edges: [['c1', 'gw'], ['gw', 'q'], ['gw', 's3']],
  },
]
