import type { Block, Chapter, Guide } from './types'

const p = (text: string): Block => ({ kind: 'p', text })
const h = (text: string): Block => ({ kind: 'h', text })
const key = (text: string): Block => ({ kind: 'key', text })
const note = (text: string): Block => ({ kind: 'note', text })
const myth = (m: string, truth: string): Block => ({ kind: 'myth', myth: m, truth })
const formula = (title: string, expr: string, example: string): Block => ({ kind: 'formula', title, expr, example })
const table = (caption: string, head: string[], rows: string[][]): Block => ({ kind: 'table', caption, head, rows })
const quiz = (question: string, options: string[], answer: number, explain: string): Block => ({ kind: 'quiz', question, options, answer, explain })
const faq = (q: string, a: string): Block => ({ kind: 'faq', q, a })
const terms = (items: [string, string][]): Block => ({ kind: 'terms', items: items.map(([term, def]) => ({ term, def })) })
const steps = (items: string[]): Block => ({ kind: 'steps', items })
const ch = (id: string, tag: string, title: string, summary: string, blocks: Block[]): Chapter => ({ id, tag, title, summary, blocks })

// ---------------------------------------------------------------- LLD/OOD Guides

const urlShortenerOOD: Guide = {
  slug: 'url-shortener-ood',
  track: 'software',
  group: 'LLD & Object-Oriented Design',
  tier: 'Advanced',
  section: 'Section 22',
  title: 'URL Shortener — OOD',
  intro: 'URL shortening is the classic LLD warm-up. This guide walks through the object model, hashing choices, collision handling, and the data model that lets you serve billions of redirects cheaply.',
  outcome: 'You will be able to design the class hierarchy, choose between hash-then-encode vs counter-based encoding, reason about collision probability, and select a storage strategy.',
  labIds: [],
  chapters: [
    ch('url-ood-reqs', 'Requirements', 'Requirements & scope', 'Pin down what the system must do before touching any design.', [
      p('A URL shortener turns a long URL into a short code (e.g. bit.ly/4xK2p) and redirects visitors. The system design has two read-heavy critical paths: shorten (write, rare) and redirect (read, very frequent).'),
      table('Functional requirements', ['Requirement', 'Detail'], [
        ['Shorten URL', 'Given a long URL, return a unique short code (≤8 chars)'],
        ['Custom alias', 'Optionally accept a user-provided alias'],
        ['Redirect', 'HTTP 301 or 302 to the original URL'],
        ['Expiry', 'Links expire after a TTL; default 1 year'],
        ['Analytics', 'Count clicks per link (stretch goal)'],
      ]),
      note('1 billion links created over 5 years → 200M active links at any time. Redirect QPS ≈ 20 000. Write QPS ≈ 50.'),
      key('The redirect path is 400× more frequent than the shorten path. Optimise for reads.'),
    ]),
    ch('url-ood-class', 'Class Design', 'Class & interface design', 'Model the domain with clean boundaries.', [
      h('Core classes'),
      p('UrlShortenerService is the entry point. It delegates to an Encoder (pure function: long URL → short code), a UrlRepository (persistence abstraction), and an AnalyticsService (async click fan-out).'),
      table('Class responsibilities', ['Class', 'Responsibility'], [
        ['UrlShortenerService', 'Orchestrates shorten() and resolve(); validates input'],
        ['Encoder', 'Converts long URL to a short code (hashing or counter-based)'],
        ['UrlRepository', 'CRUD for (shortCode → longUrl, metadata)'],
        ['CacheLayer', 'Read-through cache sitting in front of UrlRepository'],
        ['AnalyticsService', 'Fire-and-forget click event writer'],
        ['ExpiryManager', 'Background job: scan and delete expired links'],
      ]),
      myth('Use a single God class with all logic', 'Separate the encoding algorithm, persistence, and routing — they evolve independently and have different test boundaries.'),
    ]),
    ch('url-ood-encoding', 'Encoding', 'Hashing vs counter-based encoding', 'The two main strategies and their trade-offs.', [
      h('MD5 hash + Base62'),
      p('Hash the long URL with MD5 (128-bit), take the first 43 bits, Base62-encode → 7 chars. P(collision) ≈ 1 in 10^12 for 200M links. On collision, re-hash with a nonce.'),
      h('Auto-increment counter + Base62'),
      p('Atomic counter (or distributed: Snowflake ID) → Base62. Zero collision risk; sequential IDs are predictable so they leak creation order.'),
      table('Strategy comparison', ['Dimension', 'Hash + Base62', 'Counter + Base62'], [
        ['Collision risk', 'Small but non-zero', 'None'],
        ['Predictability', 'Random — good for privacy', 'Sequential — bad for privacy'],
        ['Distributed-safe', 'Yes', 'Needs coordination'],
        ['Hot-spot risk', 'None', 'Counter node is SPOF'],
      ]),
      key('Use counter + Base62 with a pre-allocated block per server (block size 1 000) to avoid coordination on every write.'),
    ]),
    ch('url-ood-storage', 'Storage', 'Data model & caching', 'Pick the right store and cache the hot path.', [
      p('Primary store: a wide-column or key-value DB (Cassandra or DynamoDB) keyed on shortCode. Secondary index on longUrl for deduplication.'),
      table('Schema', ['Column', 'Type', 'Notes'], [
        ['shortCode', 'VARCHAR(8) PK', 'Base62 encoded'],
        ['longUrl', 'TEXT', 'Original URL; indexed for dedup'],
        ['userId', 'UUID', 'Owner; nullable for anonymous'],
        ['createdAt', 'TIMESTAMP', ''],
        ['expiresAt', 'TIMESTAMP', 'NULL = never'],
        ['clickCount', 'BIGINT', 'Eventually consistent counter'],
      ]),
      p('Cache: Redis with LRU eviction. Cache hit for redirect saves a DB round-trip. Expected hit ratio ~90% for popular links.'),
      key('Cache the redirect path only. The write path hits the DB directly — writes are rare.'),
      quiz('What HTTP status code should a permanent redirect use?', ['200 OK', '301 Moved Permanently', '302 Found', '404 Not Found'], 1, '301 means the redirect target is permanent and browsers will cache it, reducing server load. Use 302 if you need click analytics on every visit.'),
    ]),
    ch('url-ood-scale', 'Scaling', 'Scaling the redirect path', 'From 20k RPS to 200k RPS.', [
      steps(['Add a CDN (Cloudflare/Fastly) to cache 301 redirects at the edge — most popular links never reach origin', 'Horizontal scale the redirect service (stateless); LB distributes load', 'Use read replicas for the DB; writes go to primary', 'Shard by first character of shortCode (26 shards) to distribute hot keys', 'Async analytics fan-out via Kafka; never block the redirect on a write']),
      faq('What if a short code becomes extremely popular (viral)?', 'A viral link is a hot key in the cache. Use consistent hashing with virtual nodes to spread it; also pre-warm the CDN edge cache via API on creation.'),
    ]),
  ],
}

const parkingLot: Guide = {
  slug: 'parking-lot-system',
  track: 'software',
  group: 'LLD & Object-Oriented Design',
  tier: 'Advanced',
  section: 'Section 22',
  title: 'Parking Lot System',
  intro: 'The parking lot problem exercises multi-level class design, strategy patterns, and concurrent state management. It is a staple LLD interview question at Google, Microsoft, and Uber.',
  outcome: 'You will model spot types, vehicle hierarchies, ticketing, pricing strategies, and concurrent access with correct locking.',
  labIds: [],
  chapters: [
    ch('parking-reqs', 'Requirements', 'Requirements', 'Clarify scope before writing a single class.', [
      p('A multi-floor parking lot manages entry and exit of vehicles of different sizes, issues tickets, and calculates fees.'),
      table('Requirements', ['Feature', 'Detail'], [
        ['Vehicle types', 'Motorcycle, Compact Car, Large (SUV/Van), Truck'],
        ['Spot types', 'Motorcycle spot, Compact spot, Large spot'],
        ['Spot assignment', 'Smallest available spot that fits the vehicle'],
        ['Ticket', 'Entry timestamp, spot, vehicle plate'],
        ['Pricing', 'Pluggable: hourly flat or tiered (peak/off-peak)'],
        ['Availability', 'Real-time count per floor/type'],
      ]),
    ]),
    ch('parking-classes', 'Class Design', 'Class hierarchy', 'Model with clean inheritance and composition.', [
      table('Core classes', ['Class', 'Responsibility'], [
        ['Vehicle (abstract)', 'plate, type, spotsNeeded'],
        ['Motorcycle / Car / LargVehicle / Truck', 'Concrete vehicle types'],
        ['ParkingSpot', 'spotId, type, floor, occupied, vehicle?'],
        ['ParkingFloor', 'List<ParkingSpot>; findAvailableSpot(vehicle)'],
        ['ParkingLot', 'Singleton; floors, enterVehicle, exitVehicle'],
        ['Ticket', 'ticketId, vehicle, spot, entryTime'],
        ['PricingStrategy (interface)', 'calculateFee(ticket, exitTime)'],
        ['HourlyPricing / TieredPricing', 'Concrete strategy implementations'],
      ]),
      key('Use the Strategy pattern for pricing — the algorithm can change without touching ParkingLot.'),
      myth('Put all logic in ParkingLot', 'ParkingLot should orchestrate only. Floor-level searching belongs to ParkingFloor; spot selection rules belong to a SpotAllocator strategy.'),
    ]),
    ch('parking-concurrency', 'Concurrency', 'Handling concurrent entry', 'Two cars arrive simultaneously — model the locking.', [
      p('Each ParkingFloor holds a ReentrantLock. enterVehicle() acquires the floor lock, finds a spot, marks it occupied, releases. This prevents double-assignment.'),
      p('Alternative: Optimistic locking in DB — CAS on the spot row (occupied = false → true). DB handles conflicts; retries on failure.'),
      quiz('Two vehicles arrive at the same time. What is the safest concurrency primitive?', ['Global synchronized lock on ParkingLot', 'Per-floor ReentrantLock', 'No locking — race conditions are acceptable', 'Atomic integer counter'], 1, 'Per-floor lock limits contention to one floor. A global lock serialises all entries — unnecessary bottleneck.'),
    ]),
    ch('parking-pricing', 'Pricing', 'Pricing strategies', 'Pluggable fee calculation.', [
      p('HourlyPricing: fee = ceil(durationHours) × ratePerHour. TieredPricing: different rates for peak (8am–8pm) vs off-peak. Both implement PricingStrategy.calculateFee(ticket, exitTime).'),
      faq('How do you support free first 15 minutes?', 'Add a graceMinutes field to the PricingStrategy. If duration ≤ graceMinutes, return 0.'),
    ]),
  ],
}

const eventSourcingCQRS: Guide = {
  slug: 'event-sourcing-cqrs',
  track: 'software',
  group: 'Advanced Patterns',
  tier: 'Advanced',
  section: 'Section 23',
  title: 'Event Sourcing & CQRS',
  intro: 'Event sourcing stores state as an ordered log of events rather than a mutable record. CQRS splits the write (command) model from the read (query) model. Together they enable audit trails, temporal queries, and polyglot read projections.',
  outcome: 'You will understand the event store, projections, snapshots, eventual consistency between command and query sides, and when NOT to use this pattern.',
  labIds: [],
  chapters: [
    ch('es-overview', 'Overview', 'What is event sourcing?', 'Reframe state as history.', [
      p('Traditional: UPDATE accounts SET balance = balance - 100 WHERE id = 42. Event sourced: append MoneyWithdrawn {accountId: 42, amount: 100, at: T} to the event log. The balance is derived by replaying events.'),
      key('The event log is the source of truth. The database is a cache derived from the log.'),
      myth('Event sourcing is just an audit log', 'The event log IS the data store, not an addition to it. All reads go through projections rebuilt from events.'),
    ]),
    ch('es-cqrs', 'CQRS', 'Command / Query separation', 'Two models for one domain.', [
      p('Command side: accepts commands (CreateOrder, ConfirmPayment), validates domain rules, appends events. Query side: maintains read-optimised projections (denormalised views) updated by consuming events asynchronously.'),
      table('Side-by-side', ['Dimension', 'Command side', 'Query side'], [
        ['Consistency', 'Strong — domain model enforces invariants', 'Eventual — projections lag by milliseconds'],
        ['Storage', 'Event store (append-only)', 'Read DB (SQL, search engine, cache)'],
        ['Model', 'Aggregate (DDD)', 'View model (DTO)'],
        ['Scaling', 'Moderate write load', 'Horizontal read replicas'],
      ]),
    ]),
    ch('es-snapshots', 'Snapshots', 'Snapshots & compaction', 'Avoid replaying 10 years of events.', [
      p('After N events (e.g. 500), save a snapshot of the aggregate state. On load: fetch latest snapshot, replay only events after snapshot version.'),
      p('Compaction: periodically delete events before the oldest referenced snapshot. Only safe after all projections have consumed those events.'),
      key('Snapshots are a performance optimisation, not a source of truth. Always keep raw events.'),
    ]),
    ch('es-tradeoffs', 'Trade-offs', 'When to use — and when not to', 'Honest evaluation.', [
      table('Trade-offs', ['Pro', 'Con'], [
        ['Complete audit trail', 'Eventual consistency is unfamiliar'],
        ['Temporal queries ("what was the state on Tuesday?")', 'Read projections must be rebuilt on schema change'],
        ['Multiple read models from one event stream', 'Steep learning curve for teams'],
        ['Natural integration event bus', 'Complex debugging across projections'],
      ]),
      faq('Should every service use event sourcing?', 'No. Use it when audit history, temporal queries, or multiple read models are real requirements. For simple CRUD with one read model, it adds complexity without benefit.'),
    ]),
  ],
}

const distributedTransactions: Guide = {
  slug: 'distributed-transactions-saga',
  track: 'software',
  group: 'Advanced Patterns',
  tier: 'Advanced',
  section: 'Section 23',
  title: 'Distributed Transactions & Saga Pattern',
  intro: 'Two-phase commit (2PC) is too slow for microservices. The Saga pattern breaks a distributed transaction into local transactions with compensating actions, trading strict atomicity for availability.',
  outcome: 'You will understand 2PC limitations, choreography vs orchestration sagas, compensating transactions, and idempotency requirements.',
  labIds: [],
  chapters: [
    ch('saga-2pc', '2PC', 'Why 2PC fails at scale', 'The coordinator is the bottleneck.', [
      p('2PC: Phase 1 (prepare) — coordinator asks all participants to lock and prepare. Phase 2 (commit) — coordinator sends commit/rollback. Problems: coordinator is SPOF; blocking locks during phase 1 → deadlocks under load; network partitions leave participants in-doubt forever.'),
      key('2PC works for a single database. For cross-service transactions, use Saga.'),
    ]),
    ch('saga-patterns', 'Saga Patterns', 'Choreography vs Orchestration', 'Two Saga flavours.', [
      table('Comparison', ['Dimension', 'Choreography', 'Orchestration'], [
        ['Coordination', 'Services react to events (pub/sub)', 'Central orchestrator sends commands'],
        ['Coupling', 'Low — services don\'t know each other', 'Higher — orchestrator knows all steps'],
        ['Observability', 'Hard — trace spans many services', 'Easy — orchestrator logs state'],
        ['Failure handling', 'Each service publishes failure event', 'Orchestrator triggers compensations'],
      ]),
      key('Use choreography for simple 2–3 step flows; orchestration for complex flows that need visibility and rollback logic.'),
    ]),
    ch('saga-compensation', 'Compensation', 'Compensating transactions', 'The undo button for distributed steps.', [
      p('Each Saga step has a compensating transaction that semantically reverses it. Example: Book hotel → cancel hotel reservation. Compensations must be idempotent (can be called multiple times safely).'),
      myth('Compensation is the same as rollback', 'Rollback is instant and atomic. Compensation is a new forward transaction that undoes the effect. The system moved forward; compensation moves it back asynchronously.'),
      steps(['Design each step to be idempotent using an idempotency key', 'Store saga state in a durable store (not in-memory)', 'On failure, execute compensations in reverse order', 'Log each compensation as a new event for auditability']),
    ]),
    ch('saga-idempotency', 'Idempotency', 'Idempotency patterns', 'The foundation of safe retries.', [
      p('Every step must be idempotent: calling it twice with the same input produces the same result. Implementation: include a unique requestId in every command. Before processing, check if requestId was already processed — if yes, return cached result.'),
      faq('How do you handle partial failures mid-saga?', 'The orchestrator detects the failure (via timeout or explicit error event), starts compensating from the last successful step backwards. Use a durable state machine — not in-memory — so crashes don\'t lose saga progress.'),
    ]),
  ],
}

const apiGatewayDesign: Guide = {
  slug: 'api-gateway-design',
  track: 'software',
  group: 'Networking & APIs',
  tier: 'Advanced',
  section: 'Section 24',
  title: 'API Gateway Design',
  intro: 'An API Gateway is the single entry point for all client requests. It handles routing, auth, rate limiting, protocol translation, and observability — keeping those cross-cutting concerns out of every microservice.',
  outcome: 'You will design an API gateway with routing rules, JWT validation, rate limiting per key, circuit breaking, and request/response transformation.',
  labIds: [],
  chapters: [
    ch('apigw-responsibilities', 'Overview', 'Gateway responsibilities', 'What belongs in a gateway vs a service.', [
      table('Cross-cutting concerns the gateway owns', ['Concern', 'Mechanism'], [
        ['Authentication', 'JWT / OAuth2 token validation; API key lookup'],
        ['Authorisation', 'Coarse-grained (is the caller allowed to call this route?)'],
        ['Rate limiting', 'Token bucket per API key / IP; return 429 on exhaust'],
        ['Routing', 'Path prefix, header, or method → upstream service'],
        ['Load balancing', 'Round-robin or weighted across upstream instances'],
        ['Circuit breaking', 'Open circuit after N consecutive 5xx; return 503 fast'],
        ['Request transformation', 'Header injection, path rewriting, protocol translation'],
        ['Observability', 'Access logs, distributed trace context injection'],
      ]),
      key('Gateways handle cross-cutting concerns. Services focus on domain logic.'),
    ]),
    ch('apigw-rate-limit', 'Rate Limiting', 'Token bucket rate limiting', 'Algorithm and distributed state.', [
      p('Token bucket: each API key has a bucket with capacity C and refill rate R tokens/second. Each request consumes 1 token. When bucket is empty → 429. Bucket state stored in Redis with TTL.'),
      p('For multi-region: use a local in-memory counter with periodic sync to Redis. Accept small over-count in exchange for no cross-region round-trip on every request.'),
      quiz('Which rate limiting algorithm allows short bursts above the average rate?', ['Fixed window counter', 'Token bucket', 'Sliding window log', 'Leaky bucket'], 1, 'Token bucket accumulates tokens up to capacity C, allowing bursts of size C even if average rate is lower. Fixed window and leaky bucket smooth bursts.'),
    ]),
    ch('apigw-circuit', 'Circuit Breaker', 'Circuit breaker pattern', 'Fail fast when upstream is degraded.', [
      p('States: Closed (normal, all requests pass), Open (upstream failing, all requests fail fast with 503), Half-Open (probe: allow 1 request; if succeeds → Closed; if fails → Open again).'),
      p('Thresholds: open after 50% error rate over 10 seconds OR 5 consecutive errors. Reset timer: 30 seconds in Open before transitioning to Half-Open.'),
    ]),
    ch('apigw-implementation', 'Implementation', 'Build vs buy', 'Kong, AWS API Gateway, Envoy, or custom.', [
      table('Options', ['Option', 'Pros', 'Cons'], [
        ['Kong', 'Mature plugins, Lua extensible', 'Complex ops at scale'],
        ['AWS API Gateway', 'Managed, integrates with Lambda', 'Vendor lock-in, cold starts'],
        ['Envoy + Istio', 'L7 proxy, full service mesh', 'High operational complexity'],
        ['Custom (Go/Rust)', 'Full control, low latency', 'Build and maintain cost'],
      ]),
      faq('Should the gateway do authorisation or just authentication?', 'Authentication (who are you?) belongs in the gateway. Fine-grained authorisation (can you read record 42?) belongs in the service — it needs domain context the gateway doesn\'t have.'),
    ]),
  ],
}

const serviceMesh: Guide = {
  slug: 'service-mesh-observability',
  track: 'software',
  group: 'Networking & APIs',
  tier: 'Advanced',
  section: 'Section 24',
  title: 'Service Mesh & Observability',
  intro: 'A service mesh can move traffic management, retries, and telemetry into a proxy layer, reducing duplicated networking code while adding operational components. Istio, Linkerd, and Envoy are common implementations.',
  outcome: 'You will explain the control plane / data plane split, design a proxy topology, instrument distributed tracing, and assess whether the operational cost is justified.',
  labIds: [],
  chapters: [
    ch('mesh-overview', 'Overview', 'Control plane vs data plane', 'Two distinct responsibilities.', [
      p('Data plane: sidecar proxies (Envoy) intercept all in/out traffic from every service pod. Control plane (Istiod/Pilot): configures proxies centrally — routing rules, mTLS certs, telemetry policy.'),
      key('The data plane is in the hot path. The control plane configures it, but traffic never traverses the control plane.'),
    ]),
    ch('mesh-tracing', 'Tracing', 'Distributed tracing with OpenTelemetry', 'Follow a request across 10 services.', [
      p('OpenTelemetry: vendor-neutral SDK. Instrumentation creates spans; spans form a trace. The sidecar propagates the traceparent header; each service adds its own span.'),
      p('Sampling: 100% tracing crushes storage. Use head-based sampling (1% of requests) OR tail-based sampling (100% of slow/errored requests, 1% of normal). Tail-based requires buffering spans at the collector.'),
    ]),
    ch('mesh-tradeoffs', 'Trade-offs', 'Is a service mesh worth it?', 'Cost vs benefit.', [
      table('Trade-offs', ['Pro', 'Con'], [
        ['Consistent traffic policy across services', 'Proxy adds latency and resource overhead'],
        ['Centrally managed traffic policy', 'Control plane is complex to operate'],
        ['Shared telemetry integration', 'Debugging is harder — another layer'],
        ['Out-of-box traces and metrics', 'Resource overhead (sidecar per pod)'],
      ]),
      faq('Should every company adopt a service mesh?', 'No. Compare traffic-policy consistency and telemetry needs against proxy overhead, operational complexity, and team experience. A small system may be easier to operate with explicit client libraries and platform defaults.'),
    ]),
  ],
}

const multiTenantSaaS: Guide = {
  slug: 'multi-tenant-saas',
  track: 'software',
  group: 'SaaS Architecture',
  tier: 'Advanced',
  section: 'Section 25',
  title: 'Multi-Tenant SaaS Architecture',
  intro: 'Multi-tenancy lets one deployment serve many customers. The key design axes are isolation model, data partitioning, and customisation depth — each with significant cost and complexity implications.',
  outcome: 'You will choose the right isolation model (silo, pool, bridge), design a tenant-aware data layer, and implement per-tenant config and throttling.',
  labIds: [],
  chapters: [
    ch('saas-isolation', 'Isolation', 'Isolation models', 'The silo-pool spectrum.', [
      table('Isolation models', ['Model', 'Description', 'Best for'], [
        ['Silo', 'Dedicated stack per tenant (own DB, own compute)', 'Enterprise — strict compliance, highest cost'],
        ['Pool', 'Shared DB and compute; tenant ID in every row', 'SMB — lowest cost, simplest ops'],
        ['Bridge', 'Shared compute, separate DB schema per tenant', 'Mid-market — balance cost vs isolation'],
      ]),
      key('Start with Pool. Move noisy tenants to Silo on demand. This is the tiered-tenancy model used by Salesforce and Shopify.'),
    ]),
    ch('saas-data', 'Data', 'Tenant-aware data layer', 'Never leak cross-tenant data.', [
      p('Pool model: add tenantId to every table. Use row-level security (Postgres RLS) with SET LOCAL app.tenant_id. The DB enforces tenantId automatically — application bugs can\'t leak data.'),
      p('Bridge model: separate schema per tenant in the same cluster. Connection pooling per schema (PgBouncer). Migration: run schema migration across all tenant schemas at deploy time.'),
      myth('Application-layer tenant filtering is enough', 'A bug in a WHERE clause leaks all tenants\' data. Database-enforced row-level security is the safety net.'),
    ]),
    ch('saas-throttling', 'Throttling', 'Per-tenant throttling', 'Noisy neighbours must not degrade other tenants.', [
      p('Assign each tenant a tier (Basic, Pro, Enterprise) with RPS and storage quotas. Rate limiter uses tenantId as the token bucket key. On exhaust → 429 with Retry-After header.'),
      p('Noisy query detection: slow query log + per-tenant statement timeout (Postgres statement_timeout). Automatically demote tenants generating >N slow queries/hour.'),
    ]),
    ch('saas-customisation', 'Customisation', 'Per-tenant configuration', 'Customise without forking code.', [
      p('Feature flags per tenant (LaunchDarkly or homegrown). Config stored in a TenantConfig table: (tenantId, key, value). Loaded at request time and cached in a short-TTL in-memory cache.'),
      faq('How do you support per-tenant custom domain?', 'Map custom domain → tenantId in a routing table. Reverse proxy (Nginx/Cloudflare) resolves tenantId from Host header; app reads tenantId from request context.'),
    ]),
  ],
}

const zeroDowntimeDeploy: Guide = {
  slug: 'zero-downtime-deployments',
  track: 'software',
  group: 'SaaS Architecture',
  tier: 'Advanced',
  section: 'Section 25',
  title: 'Zero-Downtime Deployments',
  intro: 'Modern systems must deploy without user-visible downtime. This guide covers rolling updates, blue-green deployments, canary releases, and the database migration patterns that make them safe.',
  outcome: 'You will design a deployment pipeline that safely migrates schema and shifts traffic, with automated rollback on error rate spikes.',
  labIds: [],
  chapters: [
    ch('zdp-strategies', 'Strategies', 'Deployment strategies', 'Four approaches with trade-offs.', [
      table('Strategies', ['Strategy', 'How', 'Trade-off'], [
        ['Rolling', 'Replace instances one at a time (K8s default)', 'Simple; both versions run simultaneously → DB must support both'],
        ['Blue-Green', 'Two identical envs; flip LB to green', 'Fast rollback; doubles infra cost'],
        ['Canary', 'Route 1% of traffic to new version; ramp up', 'Real traffic validation; complex routing'],
        ['Feature flags', 'Ship code off; enable per user/% via flag', 'Decouple deploy from release; flag debt'],
      ]),
    ]),
    ch('zdp-db-migrations', 'DB Migrations', 'Expand-Contract pattern', 'The safe way to migrate a schema.', [
      p('Never drop a column in one deploy. Use Expand-Contract: Deploy 1 — ADD new column, write to both old and new. Deploy 2 — backfill old rows; switch reads to new column. Deploy 3 — stop writing to old column. Deploy 4 — DROP old column.'),
      key('Any migration must be backward-compatible with the previous version of the app. Rolling deploys mean both versions run simultaneously.'),
      steps(['Add new column (nullable or with default)', 'Dual-write: app writes both old and new column', 'Backfill: background job fills new column for old rows', 'Switch reads to new column', 'Stop writes to old column', 'Drop old column in a later release']),
    ]),
    ch('zdp-rollback', 'Rollback', 'Automated rollback', 'Detect and revert on error spikes.', [
      p('Monitor error rate and p99 latency during canary ramp. If error rate > 1% or p99 > SLO threshold, automatically roll back: shift traffic back to old version and alert on-call.'),
      p('K8s: rollout undo. Blue-green: flip LB back to blue. Canary: set weight=0 on new version. Automated via Flagger or Argo Rollouts.'),
    ]),
    ch('zdp-feature-flags', 'Feature Flags', 'Feature flags for safe releases', 'Decouple shipping from releasing.', [
      p('Ship dark code (feature off). Enable for internal users, then 1%, then 10%, then 100%. Roll back by toggling flag — no deploy needed. Flags stored in a config service with <100 ms propagation.'),
      myth('Feature flags are only for A/B testing', 'Feature flags are the primary risk-reduction tool for large features. Dark launches, targeted rollouts, and emergency kill switches all use them.'),
    ]),
  ],
}

const idempotencyDelivery: Guide = {
  slug: 'idempotency-exactly-once',
  track: 'software',
  group: 'Advanced Patterns',
  tier: 'Advanced',
  section: 'Section 23',
  title: 'Idempotency & Exactly-Once Delivery',
  intro: 'Networks are unreliable. Clients retry. Exactly-once semantics prevent double-charges, duplicate emails, and corrupted state — but they come at a cost. This guide explains when you need them and how to implement them.',
  outcome: 'You will implement idempotency keys, understand at-least-once vs exactly-once, design deduplication at the message consumer, and choose between client-side and server-side deduplication.',
  labIds: [],
  chapters: [
    ch('idemp-overview', 'Overview', 'Delivery guarantees', 'The three levels.', [
      table('Delivery guarantees', ['Guarantee', 'Description', 'Cost'], [
        ['At-most-once', 'Send once; drop on failure. No duplicates but may lose messages.', 'Lowest — no retry'],
        ['At-least-once', 'Retry until ack. Duplicates possible; loss not.', 'Medium — requires idempotent consumers'],
        ['Exactly-once', 'No duplicates, no loss. Hardest to implement.', 'Highest — distributed coordination'],
      ]),
      key('At-least-once + idempotent consumers = effectively exactly-once at lower cost.'),
    ]),
    ch('idemp-keys', 'Idempotency Keys', 'Server-side idempotency keys', 'The standard pattern for payment APIs.', [
      p('Client generates a UUID idempotency key and sends it on the first request and all retries. Server: before processing, check if key is in an idempotency_keys table. If yes → return cached response. If no → process, write key + response atomically.'),
      p('Key TTL: 24 hours for payments; 1 hour for other mutations. After TTL, the key can be reused (legitimate retry window has closed).'),
      myth('Using the same endpoint twice with the same body is safe without idempotency keys', 'The server cannot distinguish intent to retry from a duplicate request without an explicit key. Idempotency keys are the client\'s explicit signal.'),
    ]),
    ch('idemp-kafka', 'Kafka Dedup', 'Consumer-side deduplication in Kafka', 'At-least-once consumers must deduplicate.', [
      p('Kafka guarantees at-least-once by default. Consumer deduplication: maintain a processed_message_ids set in Redis (or DB) with TTL. Before processing, check if messageId is in the set. If yes → ack and skip. If no → process → write to set → ack.'),
      p('Kafka Streams and Kafka\'s exactly-once transaction API (EOS) provide exactly-once at the broker level, but only within the Kafka ecosystem.'),
    ]),
    ch('idemp-db', 'Database', 'Idempotent database writes', 'INSERT ON CONFLICT DO NOTHING.', [
      steps(['Add a unique constraint on (idempotency_key)', 'INSERT INTO orders (..., idempotency_key) VALUES (...) ON CONFLICT (idempotency_key) DO NOTHING RETURNING *', 'If RETURNING returns nothing → conflict → fetch the existing row and return it', 'Wrap the idempotency check and business logic in a transaction']),
      faq('What if the process crashes after writing to the DB but before returning the response?', 'The client retries with the same idempotency key. The server finds the existing row and returns the cached response. The operation is idempotent.'),
    ]),
  ],
}

const rateLimitingArchitecture: Guide = {
  slug: 'rate-limiting-architectures',
  track: 'software',
  group: 'Networking & APIs',
  tier: 'Advanced',
  section: 'Section 24',
  title: 'Rate Limiting Architectures',
  intro: 'Rate limiting protects services from overload and abuse. This guide compares the four main algorithms, explains distributed rate limiting with Redis, and covers the edge cases that trip up most implementations.',
  outcome: 'You will choose the right algorithm for a given scenario, implement a token bucket in Redis, and handle the synchronisation trade-offs in a multi-region setup.',
  labIds: [],
  chapters: [
    ch('rl-algorithms', 'Algorithms', 'Four rate limiting algorithms', 'Each solves a different problem.', [
      table('Algorithm comparison', ['Algorithm', 'Mechanism', 'Burst allowed?', 'Memory'], [
        ['Fixed window', 'Count requests per time window', 'Yes — at boundary', 'O(1)'],
        ['Sliding window log', 'Store timestamp of each request', 'No', 'O(rate × window)'],
        ['Sliding window counter', 'Interpolate between two fixed windows', 'Approximate', 'O(1)'],
        ['Token bucket', 'Tokens refill at rate R; requests consume tokens', 'Yes — up to capacity C', 'O(1)'],
        ['Leaky bucket', 'Fixed output rate; excess queued or dropped', 'No', 'O(queue)'],
      ]),
      key('Token bucket is the most common choice — it allows short bursts while enforcing an average rate.'),
    ]),
    ch('rl-redis', 'Redis Implementation', 'Distributed token bucket with Redis', 'Atomic ops prevent races.', [
      p('Store bucket state as a Redis hash: {tokens: float, lastRefill: timestamp}. Use a Lua script (runs atomically on Redis): compute elapsed time → add tokens (capped at capacity) → if tokens ≥ 1 → decrement → allow; else → reject.'),
      p('Lua script runs atomically — no race between read and write. TTL on the key auto-deletes idle buckets.'),
      myth('Redis rate limiting adds no latency', 'Each request requires a Redis round-trip (~0.5 ms LAN). Use a local in-memory pre-limiter for the first check; fall back to Redis only if the local estimate allows.'),
    ]),
    ch('rl-distributed', 'Distributed', 'Multi-region rate limiting', 'Consistency vs latency trade-off.', [
      p('Option 1 — Centralised Redis: all regions hit one cluster. Accurate; adds ~50 ms cross-region latency to every request. Option 2 — Local counters with sync: each region allows up to quota/N (N = regions). Over-count possible at boundaries but no cross-region latency. Option 3 — Gossip-based: regions periodically exchange counts; approximate but low latency.'),
      faq('How do you rate-limit across a fleet of 1000 API servers without a central bottleneck?', 'Use consistent hashing to route each API key to a designated limiter node. That node is the authority for that key. Requests for other keys route to their authority nodes via a sidecar.'),
    ]),
    ch('rl-headers', 'Headers', 'Rate limit response headers', 'Signal limits to clients.', [
      p('Standard headers: X-RateLimit-Limit (max requests in window), X-RateLimit-Remaining (remaining in current window), X-RateLimit-Reset (UTC epoch when window resets), Retry-After (seconds to wait on 429).'),
      steps(['Return 429 Too Many Requests on exhaustion', 'Set Retry-After header to the reset time', 'Log the rejection with API key for abuse detection', 'Increment a per-key rejection counter — alert ops if >1000/min from one key']),
    ]),
  ],
}

const dataPartitioning: Guide = {
  slug: 'data-partitioning-strategies',
  track: 'software',
  group: 'Database Design',
  tier: 'Advanced',
  section: 'Section 26',
  title: 'Data Partitioning Strategies',
  intro: 'When a single DB node cannot handle your dataset or QPS, you partition (shard). The partitioning key and strategy determine whether your system scales gracefully or creates hotspots.',
  outcome: 'You will choose a partitioning strategy, reason about hotspots, design rebalancing, and handle cross-shard queries.',
  labIds: [],
  chapters: [
    ch('dp-strategies', 'Strategies', 'Partitioning strategies', 'Three main approaches.', [
      table('Strategies', ['Strategy', 'How', 'Hot spot risk', 'Rebalance difficulty'], [
        ['Range', 'Key ranges assigned to shards (A–M on shard 1, N–Z on shard 2)', 'High if data is skewed', 'Easy — split range'],
        ['Hash', 'hash(key) % N → shard', 'Low — uniform distribution', 'Hard — rehash all keys'],
        ['Directory', 'Lookup table: key → shard', 'None', 'Easy — update table'],
        ['Consistent hashing', 'Keys and nodes on a ring; key → nearest node clockwise', 'Low', 'Easy — move O(K/N) keys on change'],
      ]),
      key('Consistent hashing is the standard choice for distributed caches and NoSQL stores — minimal key movement when nodes change.'),
    ]),
    ch('dp-hotspot', 'Hotspots', 'Hotspot mitigation', 'The celebrity key problem.', [
      p('A single key receiving disproportionate traffic (a celebrity tweet, a viral video) can overwhelm one shard. Mitigations: (1) add a random suffix to the key (key_0 through key_9) → 10× spread across the hash ring; (2) cache at a higher layer; (3) replicate hot shards.'),
      myth('Hash partitioning eliminates hotspots', 'Hash partitioning gives uniform distribution across random keys. A single extremely hot key still lands on one shard. It is a throughput problem, not a distribution problem.'),
    ]),
    ch('dp-rebalance', 'Rebalancing', 'Rebalancing without downtime', 'Adding and removing nodes live.', [
      steps(['Add new node to ring (consistent hashing) or split a range', 'Stream data to new node from neighbour — consistent hashing: only 1/N of keys move', 'New node starts accepting requests when data transfer is complete', 'Remove old node — drain connections first', 'Monitor shard sizes; trigger rebalance if any shard is >2× average']),
    ]),
    ch('dp-cross-shard', 'Cross-shard', 'Cross-shard queries', 'The hardest problem in sharding.', [
      p('Cross-shard queries require scatter-gather: fan out to all shards, collect results, merge. Expensive. Avoid by: (1) partitioning by the most common query key; (2) denormalising — store pre-joined data on each shard; (3) using a secondary index stored separately.'),
      faq('How does DynamoDB handle global secondary indexes?', 'DynamoDB copies index attributes to a separate partition managed by a different set of storage nodes. Writes are synchronised; indexes have eventual consistency for strong read workloads.'),
    ]),
  ],
}

const consensusAlgorithms: Guide = {
  slug: 'consensus-algorithms',
  track: 'software',
  group: 'Database Design',
  tier: 'Expert',
  section: 'Section 26',
  title: 'Consensus Algorithms — Raft & Paxos',
  intro: 'Consensus lets a cluster of nodes agree on a value even when some nodes fail. Raft makes this understandable; Paxos is the foundation. Both power distributed databases, leader election, and configuration stores like etcd and ZooKeeper.',
  outcome: 'You will explain the Raft leader election and log replication protocol, understand why 2f+1 nodes are needed to tolerate f failures, and know when to use an off-the-shelf consensus library vs rolling your own.',
  labIds: [],
  chapters: [
    ch('consensus-problem', 'Problem', 'The consensus problem', 'Why agreement is hard.', [
      p('Three properties any correct consensus algorithm must satisfy: (1) Agreement — all correct nodes decide the same value. (2) Validity — the decided value was proposed by some node. (3) Termination — every correct node eventually decides.'),
      p('FLP impossibility: in a fully asynchronous system, no deterministic algorithm can guarantee consensus even with one faulty node. Practical systems assume partial synchrony (bounded message delays) to escape FLP.'),
      key('Real systems assume partial synchrony. Pure async consensus is provably impossible.'),
    ]),
    ch('consensus-raft', 'Raft', 'Raft leader election & log replication', 'The understandable consensus algorithm.', [
      p('Raft nodes are in one of three states: Leader, Follower, or Candidate. A leader is elected by majority vote. The leader receives client writes, appends them to its log, replicates to a majority of followers, then commits.'),
      steps(['Follower has not heard from leader in election timeout → becomes Candidate', 'Candidate increments its term, votes for itself, sends RequestVote RPCs', 'If majority votes received → becomes Leader; starts sending AppendEntries heartbeats', 'Leader replicates log entries; commits when majority acknowledges', 'If leader fails → new election; new leader must have the most up-to-date log']),
      formula('Fault tolerance', 'Tolerate f failures with 2f+1 nodes', 'Tolerate 2 failures: need 5 nodes (quorum = 3)'),
    ]),
    ch('consensus-paxos', 'Paxos', 'Paxos basics', 'The original — and still dominant in production.', [
      p('Paxos has two phases: Prepare (Proposer asks Acceptors to promise not to accept lower-numbered proposals) and Accept (Proposer sends the value with the highest proposal number; Acceptors accept if promise holds). Chosen when a majority of Acceptors accept.'),
      p('Multi-Paxos optimises: once a stable leader exists, skip the Prepare phase for subsequent values. This is what Google Chubby and Apache ZooKeeper (ZAB) are based on.'),
    ]),
    ch('consensus-practical', 'Practice', 'When to use consensus', 'etcd, ZooKeeper, or roll your own?', [
      table('Use cases', ['Use case', 'Tool'], [
        ['Distributed lock / leader election', 'etcd or ZooKeeper'],
        ['Kubernetes control plane state', 'etcd'],
        ['Distributed config store', 'etcd, Consul'],
        ['Custom distributed DB', 'Raft library (raft-rs, hashicorp/raft)'],
        ['Never', 'Implementing Paxos from scratch in production'],
      ]),
      faq('Why do databases like CockroachDB and TiKV use Raft?', 'Each partition (range) is a Raft group. The Raft log is the write-ahead log for that partition. Leader receives writes, replicates to replicas, commits when majority acks. This gives linearisable reads and writes across a distributed key-value layer.'),
    ]),
  ],
}

const writeAheadLog: Guide = {
  slug: 'write-ahead-log-durability',
  track: 'software',
  group: 'Database Design',
  tier: 'Advanced',
  section: 'Section 26',
  title: 'Write-Ahead Log & Durability',
  intro: 'The WAL (write-ahead log) is the core durability mechanism of every serious database. Understanding it explains crash recovery, replication, and why `fsync` matters.',
  outcome: 'You will explain WAL structure, crash recovery via REDO/UNDO, how WAL enables streaming replication, and the performance implications of fsync and group commit.',
  labIds: [],
  chapters: [
    ch('wal-basics', 'Basics', 'WAL basics', 'Log first, then modify.', [
      p('Rule: before modifying any page on disk, write a log record describing the change. The log is append-only (sequential writes → fast). After a crash, replay log from last checkpoint to recover committed transactions.'),
      key('Sequential log writes are 100× faster than random page writes. The WAL is why databases can be both durable and fast.'),
    ]),
    ch('wal-recovery', 'Recovery', 'REDO and UNDO recovery', 'Crash recovery in two passes.', [
      steps(['Restart: scan WAL from last checkpoint', 'REDO pass: re-apply all changes in the log (committed or not)', 'UNDO pass: roll back any transactions that were not committed (no end-of-transaction marker in log)', 'Database is now in consistent state; accept connections']),
      p('Postgres WAL: each record has a LSN (Log Sequence Number). Recovery replays from the LSN recorded in the checkpoint. Hot standby reads WAL stream and applies in real time — this is streaming replication.'),
    ]),
    ch('wal-fsync', 'fsync', 'fsync and group commit', 'Durability vs throughput.', [
      p('fsync() ensures the WAL record is on stable storage before acknowledging commit. Without fsync: fast but data loss on power failure. fsync() on every transaction: safe but 1 disk write = 1 TPS cap.'),
      p('Group commit: batch N transactions\' WAL records into one fsync. Each transaction waits a maximum of T ms (e.g. 2 ms) for the batch to fill. Result: N× throughput, T ms latency added. Postgres, MySQL InnoDB, and RocksDB all use group commit.'),
      quiz('What is the purpose of a checkpoint in WAL-based recovery?', ['To stop all writes and flush dirty pages to disk', 'To mark a point from which recovery need not go further back, reducing recovery time', 'To compact old log segments', 'To flush the WAL to object storage'], 1, 'Checkpoint: flush dirty pages to disk and record the LSN. Recovery only needs to replay from the checkpoint LSN, not from the beginning of the log.'),
    ]),
    ch('wal-replication', 'Replication', 'WAL-based replication', 'Stream the log to replicas.', [
      p('Postgres logical replication: WAL records decoded into row-level change events (INSERT/UPDATE/DELETE) and streamed to subscribers. Physical replication: raw WAL bytes streamed to standby, applied directly — fastest but requires identical major version.'),
      faq('What is the difference between synchronous and asynchronous replication?', 'Sync: primary waits for at least one replica to acknowledge WAL before confirming commit. RPO = 0 (no data loss on failover). Penalty: added latency. Async: primary does not wait; faster but replica may lag → data loss on failure.'),
    ]),
  ],
}

const realTimeCollaboration: Guide = {
  slug: 'real-time-collaboration',
  track: 'software',
  group: 'Advanced Patterns',
  tier: 'Expert',
  section: 'Section 27',
  title: 'Real-Time Collaboration — OT & CRDT',
  intro: 'Google Docs, Figma, and Notion allow multiple users to edit simultaneously. This requires either Operational Transformation (OT) or Conflict-Free Replicated Data Types (CRDTs) to merge concurrent edits without conflicts.',
  outcome: 'You will understand OT transformation rules, CRDT properties, the trade-offs between the two approaches, and how to build a simple collaborative text editor.',
  labIds: [],
  chapters: [
    ch('collab-problem', 'Problem', 'The concurrent edit problem', 'Why merging edits is hard.', [
      p('User A inserts "X" at position 3. User B deletes character at position 3. If applied naively in either order, the result differs. Concurrency control must produce the same result regardless of message order.'),
      key('The core invariant: all clients converge to the same state after applying all operations, regardless of the order they receive them.'),
    ]),
    ch('collab-ot', 'OT', 'Operational Transformation', 'Transform operations against concurrent changes.', [
      p('OT: before applying a received operation, transform it against all concurrent operations that have already been applied locally. Transform functions adjust positions to account for prior insertions and deletions.'),
      p('Google Docs, Etherpad. Requires a central server to establish a canonical operation order. Clients send operations to the server; server transforms and broadcasts.'),
      table('OT vs CRDT', ['Dimension', 'OT', 'CRDT'], [
        ['Coordination', 'Needs central server for ordering', 'Peer-to-peer; no central server needed'],
        ['Complexity', 'Transform functions are tricky to implement correctly', 'Data structure complexity'],
        ['Latency', 'Round-trip to server before applying', 'Apply locally first; merge on sync'],
        ['Examples', 'Google Docs, ShareDB', 'Figma, Automerge, Yjs'],
      ]),
    ]),
    ch('collab-crdt', 'CRDT', 'Conflict-Free Replicated Data Types', 'Merge by design.', [
      p('CRDTs are data structures where concurrent updates can always be merged. The merge operation is commutative, associative, and idempotent — so order doesn\'t matter.'),
      p('RGA (Replicated Growable Array): each character gets a unique ID. Insertions reference the ID of the preceding character. Deletions mark a character as "tombstone" rather than removing it. Merge: union of all characters, ordered by ID.'),
      p('Yjs and Automerge are production CRDT libraries. Figma uses a custom CRDT for its design graph.'),
    ]),
    ch('collab-awareness', 'Awareness', 'Presence and awareness', 'Who else is here?', [
      p('Awareness state (cursor position, selection, online status) is ephemeral — it does not need CRDT or OT guarantees. Broadcast via WebSocket; each client maintains a local awareness map. No persistence needed.'),
      faq('How does Figma handle multiplayer at scale?', 'Figma uses a WebSocket server per document session. All clients connect to the same session server; it broadcasts operations in arrival order. The design graph is a custom CRDT. Persistence is a separate write path to object storage.'),
    ]),
  ],
}

const globalCDN: Guide = {
  slug: 'global-cdn-architecture',
  track: 'software',
  group: 'Networking & APIs',
  tier: 'Advanced',
  section: 'Section 24',
  title: 'Global CDN Architecture',
  intro: 'A CDN (Content Delivery Network) moves content closer to users by caching at edge PoPs worldwide. Understanding CDN architecture is essential for designing low-latency, high-availability global systems.',
  outcome: 'You will design a CDN with PoP selection, cache hierarchy, cache invalidation, and origin shield patterns.',
  labIds: [],
  chapters: [
    ch('cdn-overview', 'Overview', 'CDN architecture overview', 'PoPs, edges, and origin.', [
      p('CDN anatomy: Origin (your servers), Regional Edge Caches (mid-tier, e.g. 10 globally), Edge PoPs (100–200 globally, close to users). Request path: user → nearest PoP → regional edge → origin (on cache miss). Each hop caches the response.'),
      key('The CDN is a cache hierarchy. The key design question is what to cache and for how long.'),
    ]),
    ch('cdn-cache', 'Caching', 'Cache-Control and invalidation', 'Tell the CDN what to cache.', [
      p('Cache-Control: max-age=86400 tells CDNs to cache for 1 day. s-maxage overrides for CDN only. Vary: Accept-Encoding creates separate cache entries per encoding. Surrogate-Control is CDN-specific and stripped before reaching browsers.'),
      p('Invalidation: CDN APIs let you purge by URL or tag. Cloudflare Cache Tags: attach tags to responses; purge all URLs with a given tag in one API call. Useful for content revisions.'),
      myth('Setting max-age=0 prevents CDN caching', 'max-age=0 means "revalidate before serving." CDNs may still serve stale content without revalidation under load. Use Cache-Control: no-store to prevent caching entirely.'),
    ]),
    ch('cdn-shield', 'Origin Shield', 'Origin shield pattern', 'Protect origin from cache miss storms.', [
      p('Origin shield: a single regional edge node sits between all PoPs and the origin. All PoP cache misses go to the shield, not origin directly. The shield has a larger cache; most PoP misses are hits at the shield. Origin sees dramatically fewer requests.'),
      p('Use case: a global media event (sports final). Thousands of PoPs simultaneously miss on a new segment. Without origin shield, origin sees thousands of requests simultaneously. With shield: at most one request per segment reaches origin.'),
    ]),
    ch('cdn-dynamic', 'Dynamic', 'Dynamic content and edge computing', 'Beyond static files.', [
      p('Edge computing (Cloudflare Workers, Lambda@Edge) runs code at the PoP. Use cases: A/B testing at edge (no origin round-trip), authentication token validation, request rewriting, personalised content assembly.'),
      faq('When should you NOT use a CDN?', 'Highly personalised content that cannot be shared across users, real-time data that changes faster than any useful TTL, and write-heavy APIs. CDNs add value only when responses are cacheable across users.'),
    ]),
  ],
}

const distributedTracing: Guide = {
  slug: 'distributed-tracing-systems',
  track: 'software',
  group: 'Networking & APIs',
  tier: 'Advanced',
  section: 'Section 24',
  title: 'Distributed Tracing Systems',
  intro: 'In a microservices architecture, a single user request can touch 20 services. Distributed tracing stitches those spans into a single timeline, making latency and error root-cause analysis tractable.',
  outcome: 'You will design a tracing system with context propagation, sampling strategies, a trace collector pipeline, and a UI for trace analysis.',
  labIds: [],
  chapters: [
    ch('trace-concepts', 'Concepts', 'Spans, traces, and context propagation', 'The building blocks.', [
      terms([
        ['Trace', 'The complete record of a single request across all services; identified by a traceId (UUID)'],
        ['Span', 'A single unit of work (service call, DB query); has spanId, parentSpanId, start, duration, attributes'],
        ['Context propagation', 'The traceparent header (W3C standard) carries traceId + spanId across service boundaries'],
        ['Root span', 'The first span; has no parentSpanId; represents the user-facing operation'],
      ]),
    ]),
    ch('trace-otel', 'OpenTelemetry', 'OpenTelemetry instrumentation', 'The standard SDK.', [
      p('OpenTelemetry (OTel): vendor-neutral SDK + wire protocol (OTLP). SDK creates spans automatically for HTTP calls, DB queries (auto-instrumentation via monkey-patching). Manual instrumentation: tracer.startSpan(), span.setAttribute(), span.end().'),
      p('Exporter sends spans to an OTel Collector (gateway). Collector batches, filters, and routes to backends (Jaeger, Tempo, Datadog, Honeycomb).'),
    ]),
    ch('trace-sampling', 'Sampling', 'Sampling strategies', 'You cannot trace everything.', [
      table('Sampling strategies', ['Strategy', 'How', 'Best for'], [
        ['Head-based (probabilistic)', '1% of traces sampled at ingress', 'Low cost; misses rare slow/error traces'],
        ['Head-based (rate limiting)', 'N traces/second regardless of QPS', 'Bounded volume'],
        ['Tail-based', 'Buffer all spans; decide after trace is complete; always keep slow/error traces', 'Best signal; high collector memory'],
        ['Always-on for errors', 'Normal sampling + 100% of error traces', 'Good default for most systems'],
      ]),
      key('Tail-based sampling gives the best signal but requires buffering all spans in the collector. Use it only if you have the budget.'),
    ]),
    ch('trace-pipeline', 'Pipeline', 'Trace pipeline design', 'From SDK to storage.', [
      p('SDK → OTLP → Collector (agent sidecar) → Collector (gateway, centralised) → Storage backend (Jaeger, Tempo).'),
      p('Tempo (Grafana): stores raw trace data in object storage (S3), indexed by traceId. Query by traceId is cheap. Query by service/operation requires a TraceQL search index.'),
      faq('How do you correlate traces with logs and metrics?', 'Inject traceId into every log line (structured logging middleware). Add traceId as a label on metrics at the span level. Use Grafana to pivot from metric anomaly → correlated trace → log lines.'),
    ]),
  ],
}

const socialMediaFeedOOD: Guide = {
  slug: 'social-media-feed-ood',
  track: 'software',
  group: 'LLD & Object-Oriented Design',
  tier: 'Advanced',
  section: 'Section 22',
  title: 'Social Media Feed — OOD',
  intro: 'The social media feed is the most complex LLD problem: it involves user graphs, ranking algorithms, fan-out strategies, and real-time push. This guide models the domain objects and designs the feed generation pipeline.',
  outcome: 'You will model Post, User, Follow, FeedItem entities, choose between push and pull fan-out, and design a ranking pipeline.',
  labIds: [],
  chapters: [
    ch('feed-domain', 'Domain', 'Domain model', 'Core entities and relationships.', [
      table('Entities', ['Entity', 'Key attributes', 'Relationships'], [
        ['User', 'userId, username, followerCount, followingCount', 'follows/followed-by User; authors Posts'],
        ['Post', 'postId, authorId, content, mediaUrls, createdAt, likeCount', 'authored by User; tagged with Hashtag'],
        ['Follow', 'followerId, followeeId, createdAt', 'User → User relationship'],
        ['FeedItem', 'userId, postId, score, insertedAt', 'Denormalised feed entry per user'],
      ]),
    ]),
    ch('feed-fanout', 'Fan-out', 'Push vs pull fan-out', 'The classic trade-off.', [
      table('Fan-out strategies', ['Strategy', 'How', 'Trade-off'], [
        ['Push (fan-out on write)', 'On post creation, write FeedItem to every follower\'s feed cache', 'Fast read (O(1)); slow write for celebrities (10M followers)'],
        ['Pull (fan-out on read)', 'On feed load, fetch posts from all followees and merge', 'Simple write; slow read (O(followees))'],
        ['Hybrid', 'Push for normal users; pull for celebrities; merge at read time', 'Best of both; complex implementation'],
      ]),
      key('Twitter uses hybrid: push for users with <1M followers; pull for celebrity accounts. Instagram uses a similar approach.'),
    ]),
    ch('feed-ranking', 'Ranking', 'Feed ranking pipeline', 'Beyond reverse chronological.', [
      p('Candidate generation: retrieve top 500 recent FeedItems from cache. Scoring: ML model scores each item (recency × engagement score × author affinity × content quality). Filtering: remove seen items, blocked users, low-quality. Final: return top 50 items.'),
      p('Signals: likes/comments in first 30 min (early engagement), author-viewer interaction history, media type preference (video vs text), time of day.'),
    ]),
    ch('feed-realtime', 'Real-time', 'Real-time feed updates', 'Push new posts to open clients.', [
      p('WebSocket long-polling or Server-Sent Events (SSE) for real-time feed updates. On new FeedItem insertion (after fan-out), publish to a Pub/Sub channel keyed by userId. Feed service subscribes and pushes to open WebSocket connections.'),
      faq('How do you handle a user with 50M followers posting?', 'Use an async fan-out queue (Kafka). Post creation publishes to the queue. Fan-out workers consume and write to follower feed caches in parallel. The post appears in follower feeds over seconds, not milliseconds — acceptable trade-off for celebrities.'),
    ]),
  ],
}

const hotelBookingSystem: Guide = {
  slug: 'hotel-booking-system',
  track: 'software',
  group: 'LLD & Object-Oriented Design',
  tier: 'Advanced',
  section: 'Section 22',
  title: 'Hotel Booking System',
  intro: 'Hotel booking exercises inventory management, double-booking prevention, pricing engines, and payment integration. The concurrency constraints are more complex than a typical reservation system.',
  outcome: 'You will model rooms, reservations, and pricing; prevent double-booking with optimistic locking; and design a cancellation and refund workflow.',
  labIds: [],
  chapters: [
    ch('hotel-domain', 'Domain', 'Domain model', 'Rooms, guests, and reservations.', [
      table('Core classes', ['Class', 'Key attributes'], [
        ['Hotel', 'hotelId, name, location, rooms'],
        ['Room', 'roomId, hotelId, type (single/double/suite), pricePerNight, amenities'],
        ['Reservation', 'reservationId, roomId, guestId, checkIn, checkOut, totalPrice, status (confirmed/cancelled/no-show)'],
        ['Guest', 'guestId, name, email, loyaltyPoints'],
        ['PricingEngine', 'calculatePrice(room, checkIn, checkOut, demand)'],
      ]),
    ]),
    ch('hotel-double-book', 'Concurrency', 'Preventing double-booking', 'Two guests cannot share a room.', [
      p('Optimistic locking: before confirming a reservation, check that no overlapping reservation exists for the room: SELECT COUNT(*) WHERE roomId = ? AND status = \'confirmed\' AND checkIn < reqCheckOut AND checkOut > reqCheckIn. If count > 0 → conflict. Otherwise INSERT reservation.'),
      p('Wrap in a transaction with serialisable isolation. The SELECT...INSERT block must be atomic. Postgres advisory locks or SELECT FOR UPDATE on the room row also work.'),
      key('Date range overlap condition: existing.checkIn < new.checkOut AND existing.checkOut > new.checkIn. This covers all overlap cases.'),
    ]),
    ch('hotel-pricing', 'Pricing', 'Dynamic pricing engine', 'Rates change with demand.', [
      p('Base price × demand multiplier × length-of-stay discount × loyalty discount. Demand multiplier: query occupancy for the date range (occupied / total rooms). If occupancy > 80% → 1.3× ; > 90% → 1.5×.'),
      p('Store price snapshot at reservation time — the price the guest sees cannot change after booking (legal requirement in most jurisdictions).'),
    ]),
    ch('hotel-cancellation', 'Cancellation', 'Cancellation & refunds', 'Policy-driven compensation.', [
      p('Cancellation policy (enum): FREE_CANCEL (full refund up to T hours before check-in), PARTIAL (50% refund within window), NON_REFUNDABLE. Policy stored on Reservation at booking time.'),
      p('Refund workflow: Saga — cancel reservation → trigger payment reversal → update loyalty points → send confirmation email. Use compensating transactions for failures.'),
      faq('How do you handle overbooking (airlines do it; some hotels do too)?', 'Intentional overbooking: allow reservations up to 1.05× capacity, banking on no-shows. If overbooked on check-in day, run a walk protocol: offer upgrade or alternative hotel at hotel expense.'),
    ]),
  ],
}

const libraryManagementSystem: Guide = {
  slug: 'library-management-system',
  track: 'software',
  group: 'LLD & Object-Oriented Design',
  tier: 'Foundations',
  section: 'Section 22',
  title: 'Library Management System',
  intro: 'The library system is a beginner-friendly LLD that covers catalog management, checkout workflows, fine calculation, and reservation queues. It is a staple interview question at Amazon and Microsoft.',
  outcome: 'You will model Books, Members, Borrowing, Fines, and Reservations; implement the checkout and return workflows; and calculate overdue fines.',
  labIds: [],
  chapters: [
    ch('lib-domain', 'Domain', 'Core domain model', 'Entities and relationships.', [
      table('Entities', ['Entity', 'Attributes'], [
        ['Book', 'ISBN, title, authors, genre, totalCopies, availableCopies'],
        ['BookItem', 'barcode, ISBN, shelfLocation, condition (new/good/poor), status (available/borrowed/reserved)'],
        ['Member', 'memberId, name, email, membershipExpiry, currentBorrowCount'],
        ['Borrowing', 'borrowingId, memberId, barcode, issueDate, dueDate, returnDate, fineAmount'],
        ['Reservation', 'reservationId, memberId, ISBN, createdAt, status (pending/fulfilled/cancelled)'],
      ]),
    ]),
    ch('lib-checkout', 'Checkout', 'Checkout workflow', 'Issue a book to a member.', [
      steps(['Validate member: membership not expired, borrow count < limit (e.g. 5)', 'Find available BookItem for ISBN: status = available', 'Create Borrowing record: dueDate = today + loanPeriod (14 days default)', 'Update BookItem.status = borrowed, Book.availableCopies -= 1', 'Update Member.currentBorrowCount += 1', 'Notify member with due date confirmation']),
      p('All 6 steps wrapped in a transaction. If no available copy → check for Reservation → add to reservation queue.'),
    ]),
    ch('lib-fines', 'Fines', 'Fine calculation', 'Overdue penalties.', [
      p('Fine = max(0, (returnDate - dueDate).days) × dailyRate. Daily rate: Rs 1 for children, Rs 5 for adults. Cap fine at Rs 500 — cannot exceed replacement cost.'),
      p('Payment: member pays at desk or via online portal. Borrowing record updated: fineAmount, finePaidDate. Member unblocked only after all fines paid.'),
      quiz('A book due on the 5th is returned on the 10th. Daily rate is Rs 5. What is the fine?', ['Rs 20', 'Rs 25', 'Rs 30', 'Rs 50'], 1, '5 overdue days × Rs 5 = Rs 25.'),
    ]),
    ch('lib-reservation', 'Reservations', 'Reservation queue', 'Notify next in line.', [
      p('When a borrowed book is returned: check if Reservations exist for this ISBN. If yes → pick the oldest pending reservation → send notification to member → hold BookItem for 24 hours. If member does not pick up in 24 hours → auto-cancel → notify next in queue.'),
    ]),
  ],
}

const circuitBreakerPatterns: Guide = {
  slug: 'circuit-breaker-patterns',
  track: 'software',
  group: 'Advanced Patterns',
  tier: 'Advanced',
  section: 'Section 23',
  title: 'Circuit Breaker Patterns',
  intro: 'The circuit breaker prevents cascading failures by stopping calls to a failing downstream service and returning fast errors. It is the difference between a service degrading gracefully and a site-wide outage.',
  outcome: 'You will implement the three-state machine, choose thresholds, combine with bulkheads, and test circuit breakers in production.',
  labIds: [],
  chapters: [
    ch('cb-problem', 'Problem', 'The cascading failure problem', 'Why fast failures beat slow timeouts.', [
      p('Without circuit breaker: Service A calls Service B. B is slow (DB overloaded). A\'s threads queue up waiting for B. A\'s thread pool exhausts. A becomes slow. Services calling A also slow. Entire call graph degrades.'),
      p('With circuit breaker: after N failures, A opens the circuit and immediately returns 503 to callers. A\'s threads are free. A degrades gracefully; callers can apply fallbacks.'),
      key('A circuit breaker trades correctness (always trying) for availability (failing fast and recovering).'),
    ]),
    ch('cb-states', 'State Machine', 'Three-state machine', 'Closed, Open, Half-Open.', [
      table('States', ['State', 'Behaviour', 'Transition'], [
        ['Closed', 'Normal — all requests pass through', 'Error rate > threshold → Open'],
        ['Open', 'Fast-fail — return error immediately without calling downstream', 'Timer expires → Half-Open'],
        ['Half-Open', 'Allow 1 (or N) probe requests', 'Probe succeeds → Closed; Probe fails → Open'],
      ]),
      p('Thresholds: open after 50% error rate over a 10-second sliding window OR 5 consecutive errors. Half-Open probe: allow 1 request every 30 seconds.'),
    ]),
    ch('cb-bulkhead', 'Bulkhead', 'Bulkhead pattern', 'Isolate failure domains.', [
      p('Bulkhead: separate thread pools per downstream dependency. Payment service gets 10 threads; Inventory service gets 10 threads. Payment service failure cannot exhaust Inventory\'s pool.'),
      p('Named after ship bulkheads — compartmentalise so one flooded compartment doesn\'t sink the ship.'),
      myth('Circuit breakers and bulkheads solve the same problem', 'Bulkheads limit blast radius by isolating resource pools. Circuit breakers detect and stop calls to failing dependencies. Use both together: bulkhead bounds resource consumption; circuit breaker stops wasted calls.'),
    ]),
    ch('cb-testing', 'Testing', 'Testing circuit breakers', 'Prove they work before production needs them.', [
      steps(['Unit test: inject mock downstream that returns errors; verify circuit opens at threshold', 'Integration test: bring down downstream service; verify circuit opens; bring back up; verify Half-Open probe succeeds; verify circuit closes', 'Chaos engineering: use Chaos Monkey or Gremlin to inject latency/errors in staging; verify graceful degradation', 'Synthetic monitoring: periodically send test requests through circuit breaker in production; alert if circuit is unexpectedly open']),
    ]),
  ],
}

export const GUIDES_SOFTWARE_C: Guide[] = [
  urlShortenerOOD,
  parkingLot,
  eventSourcingCQRS,
  distributedTransactions,
  apiGatewayDesign,
  serviceMesh,
  multiTenantSaaS,
  zeroDowntimeDeploy,
  idempotencyDelivery,
  rateLimitingArchitecture,
  dataPartitioning,
  consensusAlgorithms,
  writeAheadLog,
  realTimeCollaboration,
  globalCDN,
  distributedTracing,
  socialMediaFeedOOD,
  hotelBookingSystem,
  libraryManagementSystem,
  circuitBreakerPatterns,
]
