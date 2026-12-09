export const cachingDeliveryCoverage: Record<string, Record<string, string>> = {
  caching: {
    'what-is-caching': 'reuse:SSA0021:r2',
    'hit-ratio': 'scenario:cache-hit-ratio',
    'read-patterns': 'scenario:cache-miss-owner',
    'write-strategies': 'scenario:cache-write-policy',
    freshness: 'reuse:SSA0022:r5',
    'hot-keys-stampedes': 'scenario:cache-refill',
    eviction: 'scenario:cache-eviction',
    'multi-layer': 'reuse:SSA0024:r2',
    reliability: 'scenario:cache-outage',
    'design-workflow': 'scenario:cache-rollout',
    'practice-labs': 'reuse:SSA0023:r2',
  },
  'cdn-edge': {
    distance: 'scenario:cdn-round-trips',
    'how-cdn-works': 'reuse:SSA0025:path',
    'cache-keys': 'scenario:cdn-key-normalization',
    'versioned-assets': 'reuse:SSA0026:ver',
    'edge-personalisation': 'reuse:SSA0027:ec',
    'origin-shield': 'reuse:SSA0028:shield',
    'design-workflow': 'scenario:cdn-launch',
    'practice-labs': 'reuse:SSA0026:ttl',
  },
  queues: {
    'why-async': 'reuse:SSA0029:r2',
    'backlog-math': 'scenario:queue-drain',
    'delivery-semantics': 'scenario:queue-redelivery',
    'poison-dlq': 'reuse:SSA0031:r3',
    priorities: 'scenario:queue-fairness',
    'design-workflow': 'scenario:queue-export-rollout',
    'practice-labs': 'reuse:SSA0032:r2',
  },
}

export const cachingDeliveryDiagnoses: Record<string, string> = {
  'caching/what-is-caching': 'Add Redis to serve repeat reads. Connect it between the app and Postgres so only misses need the database; this check itself verifies that Redis is present.',
  'caching/freshness': 'In Redis Details, set TTL to 10 seconds. That limits the age of a cached entry if invalidation fails. The check verifies the configured TTL.',
  'caching/multi-layer': 'Trace the arrows from the client through the CDN, application, Redis and Postgres. Each cache must be on the path it is meant to shield.',
  'caching/practice-labs': 'Use at least two Redis replicas for the redundancy check. That check does not exercise failover or prevent synchronized expiry.',
  'cdn-edge/how-cdn-works': 'Connect the client to the CDN and route edge misses to the origin load balancer. Look for an arrow pointing from the edge tier toward the origin.',
  'cdn-edge/versioned-assets': 'Enable versioned asset URLs in CDN Details. A new asset gets a different URL, so a warm edge can keep serving the previous version to old clients.',
  'cdn-edge/edge-personalisation': 'Enable edge compute in CDN Details. Keep the cacheable shell shared and assemble the personalized fragment separately; the check verifies the setting.',
  'cdn-edge/origin-shield': 'Enable origin shielding in CDN Details. A shared shield reduces duplicate origin fetches from different edges; this check verifies that it is configured.',
  'cdn-edge/practice-labs': 'Check the CDN TTL in Details against the exercise target. A long TTL makes sense for fingerprinted assets because a new release uses a different URL.',
  'queues/why-async': 'Trace app → queue → worker → email provider. The app enqueues the work; the worker calls the provider after the request can return.',
  'queues/poison-dlq': 'Connect the worker to a dead-letter queue. In a real queue, cap retries before dead-lettering; this check verifies the route rather than running retries.',
  'queues/practice-labs': 'Use two distinct queues to separate urgent and bulk jobs. Assign consumers to both so separating the queues also gives each class a way to make progress.',
}

export const cachingDeliveryScenarios: Record<string, {
  title: string
  setup: string
  options: { label: string; evidence: string }[]
  answer: number
}> = {
  'cache-hit-ratio': {
    title: 'Find the load hidden in cache misses',
    setup: 'A catalog gets 24,000 reads/s. A rollout raises the hit ratio from 80% to 95%. Hits take 2 ms, misses take 42 ms, and each miss reads the database once. The rollout forecast says 3,600 database reads/s and 4 ms average latency. Which forecast should replace it?',
    options: [
      { label: '1,200 database reads/s and 4 ms average latency', evidence: '5% of 24,000 is 1,200. The average is 0.95 × 2 + 0.05 × 42 = 4 ms.' },
      { label: '3,600 database reads/s and 4 ms average latency', evidence: '3,600 reads/s is the drop in database load. The remaining 5% is 1,200 reads/s.' },
      { label: '1,200 database reads/s and 2 ms average latency', evidence: '2 ms is the hit latency alone. The 5% of reads that miss still contribute to the average.' },
    ],
    answer: 0,
  },
  'cache-miss-owner': {
    title: 'Find who fills the cache',
    setup: 'A pricing app is meant to use cache-aside for reads. The team captures a trace for a key that is missing from Redis. Which trace confirms that the application owns the miss handling?',
    options: [
      { label: 'The app calls a cache library, which queries Postgres and stores the result before returning it', evidence: 'The cache layer owns the load and fill. That is read-through from the app’s point of view.' },
      { label: 'The app checks Redis, queries Postgres on a miss, then stores the result in Redis', evidence: 'The app handles the miss, reads the source, and fills the cache. That is cache-aside.' },
      { label: 'The app always reads Postgres first, then overwrites Redis with the result', evidence: 'The app never checks for a hit first, so repeated reads still reach Postgres.' },
    ],
    answer: 1,
  },
  'cache-write-policy': {
    title: 'Keep acknowledged address changes durable',
    setup: 'An account service uses a volatile cache. Address edits are rare and most are not read soon after saving. A power loss immediately after a success response must not erase the edit. The service should also avoid filling the cache on each edit. Which write policy fits?',
    options: [
      { label: 'Acknowledge after writing the cache; flush to the database later', evidence: 'A restart before the flush can erase an edit the service already acknowledged.' },
      { label: 'Commit to the database, invalidate the old cache entry, and refill on the next read', evidence: 'The database commit makes the edit durable. Invalidating removes the old copy without warming entries that may never be read.' },
      { label: 'Write the new value to both the database and cache before acknowledging', evidence: 'The database commit meets durability, but this fills the cache even when nobody reads the new address.' },
    ],
    answer: 1,
  },
  'cache-refill': {
    title: 'Stop two kinds of stampede',
    setup: 'A deployment gives 2,000 keys the same expiry time. The homepage alone gets 500 requests during its 100 ms rebuild. The current patch adds TTL jitter and assumes that also stops duplicate homepage rebuilds. Which patch addresses both problems?',
    options: [
      { label: 'Add TTL jitter only', evidence: 'Jitter spreads expiry across keys. The homepage can still trigger up to 500 rebuilds in its own miss window.' },
      { label: 'Coalesce requests per key only', evidence: 'One rebuild per key helps the homepage, but 2,000 different keys can still begin rebuilding together.' },
      { label: 'Add TTL jitter and coalesce concurrent misses per key', evidence: 'Jitter spreads the expiries; coalescing gives the 500 homepage callers one shared rebuild.' },
    ],
    answer: 2,
  },
  'cache-eviction': {
    title: 'Protect the working set from a one-off scan',
    setup: 'A full three-entry cache contains A, B and C, each read 100 times today. A crawler then requests X, Y and Z once each. Assume no expiry. Which policy leaves A, B and C cached?',
    options: [
      { label: 'LRU: evict the least recently used entry on each insertion', evidence: 'X, Y and Z insert in order and evict all three original entries. Recency alone does not distinguish the scan.' },
      { label: 'Admit a candidate only if it has been read more often than a resident', evidence: 'Each scan key has frequency 1, below the residents’ frequency of 100, so none displaces the working set.' },
      { label: 'FIFO: evict the earliest inserted entry on each insertion', evidence: 'All three original entries are older than the scan keys, so FIFO also evicts them.' },
    ],
    answer: 1,
  },
  'cache-outage': {
    title: 'Keep the database alive during a cache outage',
    setup: 'A feed gets 12,000 reads/s. Redis normally handles 90%. The database can safely serve 2,000 reads/s and already serves 500 unrelated reads/s. During a Redis outage, the current plan lets the feed send up to 2,000 reads/s to the database. The feed can show a generic fallback. Which plan keeps the database within its limit?',
    options: [
      { label: 'Cap feed reads to the database at 1,500/s and serve the fallback for the rest', evidence: 'The feed’s 1,500 reads/s plus 500 unrelated reads/s stays within the 2,000 reads/s limit.' },
      { label: 'Cap feed reads to the database at 2,000/s', evidence: 'This leaves no room for the unrelated traffic: the database would get 2,500 reads/s.' },
      { label: 'Send all feed reads to the database until Redis returns', evidence: 'With no cache hits, the database would get 12,500 reads/s, over six times its safe limit.' },
    ],
    answer: 0,
  },
  'cache-rollout': {
    title: 'Decide what to measure before adding Redis',
    setup: 'A catalog endpoint is slow. It has no cache, and the team does not know which requests repeat or how stale results may be. The database is close to its limit. What gives the team enough evidence for a safe first rollout?',
    options: [
      { label: 'Cache every response for one hour, then measure', evidence: 'This commits to a staleness window before checking what callers can tolerate or whether results repeat.' },
      { label: 'Choose an eviction policy and size for the entire database', evidence: 'Database size does not tell you the hot working set, and sizing does not protect the miss path.' },
      { label: 'Measure read load, repeated keys and miss cost; agree on staleness and budget for cold-cache load before ramping', evidence: 'The measurements identify what is worth caching. Staleness and a safe miss budget define TTL and rollout limits.' },
    ],
    answer: 2,
  },
  'cdn-round-trips': {
    title: 'Compare the cost of a cold and warm edge',
    setup: 'A request needs three serial round trips to the server that terminates the client connection. Direct origin RTT is 150 ms, local edge RTT is 10 ms, and an edge miss adds one 140 ms round trip on an existing origin connection. A forecast says 30 ms per hit and 450 ms per miss. Ignoring processing and transfer time, which forecast should replace it?',
    options: [
      { label: '30 ms hit; 450 ms miss', evidence: 'Even on a miss, the edge handles the three client round trips. Only the fetch uses the long hop.' },
      { label: '30 ms hit; 170 ms miss', evidence: 'Three local round trips cost 30 ms. The miss adds one 140 ms origin round trip.' },
      { label: '10 ms hit; 150 ms miss', evidence: 'These figures count one local round trip. The request needs three.' },
    ],
    answer: 1,
  },
  'cdn-key-normalization': {
    title: 'Prevent wrong-language cache hits',
    setup: 'The public /help page serves English or French based on Accept-Language. Tracking parameters and User-Agent never change the response, and two hostnames have different branding. What cache key preserves correct responses without fragmenting the cache?',
    options: [
      { label: 'Path and normalized language', evidence: 'The two hostnames can still share a cache entry and return the wrong branding.' },
      { label: 'Host, path and raw query string', evidence: 'Tracking parameters create unnecessary variants, and English and French can still collide.' },
      { label: 'Host, path and the selected language (en or fr)', evidence: 'The key separates the two things that affect the response: branding by host and the selected language.' },
    ],
    answer: 2,
  },
  'cdn-launch': {
    title: 'Set a launch plan the team can verify',
    setup: 'A release serves fingerprinted scripts, shared news pages that may be 60 seconds stale, and a private /me endpoint. The team needs to prove the CDN reduces requests to origin without sharing private data. Which launch plan meets both goals?',
    options: [
      { label: 'Cache scripts long, news for up to 60 seconds, and exclude /me from shared caching; compare edge and origin request rates', evidence: 'Policies match the content and its allowed staleness. Edge and origin counts expose request offload directly.' },
      { label: 'Cache all GET responses for a year and watch edge hit ratio', evidence: 'A high hit ratio can hide stale news pages and cached private responses.' },
      { label: 'Cache only scripts and watch browser download speed', evidence: 'The policy leaves eligible news traffic at the origin, and download speed does not measure origin requests.' },
    ],
    answer: 0,
  },
  'queue-drain': {
    title: 'Size workers to clear a backlog on time',
    setup: 'A spike leaves 18,000 jobs queued. New jobs keep arriving at 100/s, and each worker completes 25 jobs/s. The runbook says six workers will clear the backlog in five minutes. Assume constant rates and no other bottlenecks. What is the smallest worker pool that actually meets that deadline?',
    options: [
      { label: '4 workers', evidence: 'Four workers process 100/s, just enough for new arrivals. The backlog never shrinks.' },
      { label: '6 workers', evidence: 'Six workers free 50 slots/s after arrivals, so the backlog takes 18,000 ÷ 50 = 360 seconds.' },
      { label: '7 workers', evidence: 'Clearing 18,000 jobs in 300 seconds needs 60 extra jobs/s, or 160 jobs/s total. Seven workers provide 175 jobs/s; six are insufficient.' },
    ],
    answer: 2,
  },
  'queue-redelivery': {
    title: 'Handle a crash between a side effect and ack',
    setup: 'A billing job calls a provider that supports idempotency keys. The provider confirms the charge, but the worker crashes before acknowledging the queue message. After its visibility timeout, another worker receives the same job. What should it do?',
    options: [
      { label: 'Charge using a fresh key for the new delivery attempt', evidence: 'The provider sees a new operation and can charge the customer twice.' },
      { label: 'Use a key derived from the same charge ID; acknowledge after the provider confirms the result', evidence: 'The provider recognizes the repeated operation and returns its result without charging again. The worker can safely acknowledge.' },
      { label: 'Acknowledge before calling the provider, so retries cannot repeat the call', evidence: 'A worker crash after ack but before the provider call would lose the charge job.' },
    ],
    answer: 1,
  },
  'queue-fairness': {
    title: 'Reserve capacity for urgent and bulk jobs',
    setup: 'Password resets need 20 jobs/s even during newsletter bursts. In the current strict-priority policy, bulk delivery stops whenever the reset queue stays busy. All jobs cost the same, and workers can process 100 jobs/s total. Which policy guarantees both classes capacity?',
    options: [
      { label: 'Use one FIFO queue for both classes', evidence: 'A full newsletter backlog can leave resets waiting behind bulk jobs.' },
      { label: 'Use strict priority: serve bulk only when the reset queue is empty', evidence: 'Under sustained reset traffic, the reset queue may never empty and bulk can starve.' },
      { label: 'Use separate queues and reserve 30 jobs/s for resets and 70 jobs/s for bulk', evidence: 'The reset pool exceeds the required 20 jobs/s, and the bulk pool can always make progress while backlogged.' },
    ],
    answer: 2,
  },
  'queue-export-rollout': {
    title: 'Ship an export queue users can rely on',
    setup: 'Exports take up to 90 seconds; users only need an immediate job ID and later status. The queue redelivers unacked work after 30 seconds. Malformed input must not keep retrying, and repeated execution must not publish multiple files. Which rollout handles the full lifecycle?',
    options: [
      { label: 'Enqueue and return a job ID; create the output once per job ID, extend visibility while active, cap retries and route failures to a DLQ', evidence: 'The ID enables status lookup, conditional creation at a stable key prevents duplicate files, visibility extension limits overlap, and the DLQ isolates persistent failures.' },
      { label: 'Enqueue and return a job ID; keep 30-second visibility and name each output by attempt', evidence: 'A 90-second job may run concurrently more than once, and attempt-specific names produce duplicate files.' },
      { label: 'Acknowledge as soon as processing begins and retry malformed jobs locally without a cap', evidence: 'A crash can lose acknowledged work, and permanent input errors can trap a worker.' },
    ],
    answer: 0,
  },
}
