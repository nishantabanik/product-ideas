import type { Problem, Requirement } from '../types'
import { COMPONENT_MAP } from '../components'

type Design = NonNullable<Problem['solution']>
type Node = Design['nodes'][number]
/** [id, type, column, replicas?, row?, config?] -> laid out left-to-right ~220px apart. */
type N = [string, string, number, number?, number?, Record<string, string>?]
const nodes = (spec: N[]): Node[] =>
  spec.map(([id, type, col, replicas, row, config]) => ({
    id, type, x: 40 + col * 220, y: 200 + (row ?? 0) * 140,
    ...(replicas && replicas > 1 ? { replicas } : {}), ...(config ? { config } : {}),
  }))
const E = (s: string): [string, string][] => s.split(' ').map(p => p.split('>') as [string, string])
const r = (id: string, text: string, check: Requirement['check'], points: number): Requirement => ({ id, text, check, points })

type Spec = {
  s: string; h: string; ref: string; rps: number; read?: number; req: string[]
  /** [text, check, points]; a budget check with usd 0 is filled with the derived budget. */
  reqs: [string, Requirement['check'], number][]
  sol: N[]; e: string; x: string; br: N[]; be: string
}
/** Budget = solution cost + ~10% headroom, rounded up to $100, so it is achievable but not loose. */
const P = (p: Spec): Partial<Problem> => {
  const sol = nodes(p.sol)
  const cost = sol.reduce((t, n) => t + (COMPONENT_MAP[n.type]?.costPerMonth ?? 0) * (n.replicas ?? 1), 0)
  const budget = Math.ceil((cost * 1.1) / 100) * 100
  return {
    statement: p.s, hint: p.h, reference: p.ref, trafficRps: p.rps, ...(p.read !== undefined ? { readRatio: p.read } : {}),
    budget, required: p.req,
    requirements: p.reqs.map(([t, c, pts], i) => r(`r${i + 1}`, c.type === 'budget' && c.usd === 0 ? t.replace('$B', `$${budget.toLocaleString('en-US')}`) : t,
      c.type === 'budget' && c.usd === 0 ? { type: 'budget', usd: budget } : c, pts)),
    solution: { nodes: sol, edges: E(p.e), explain: p.x },
    broken: { nodes: nodes(p.br), edges: E(p.be) },
  }
}
const B = { type: 'budget', usd: 0 } as const
const T = (rps: number) => ({ type: 'throughput', rps }) as const
const has = (component: string, min?: number) => ({ type: 'hasComponent', component, ...(min ? { min } : {}) }) as const
const path = (...through: string[]) => ({ type: 'path', through }) as const
const cfg = (component: string, key: string, value: string) => ({ type: 'config', component, key, value }) as const
const red = (component: string) => ({ type: 'redundant', component }) as const
const util = (pct: number) => ({ type: 'maxUtil', pct }) as const
const p95 = (ms: number) => ({ type: 'p95', ms }) as const
const noEdge = (from: string, to: string) => ({ type: 'noEdge', from, to }) as const

export const PLAY_B3: Record<string, Partial<Problem>> = {
  'Twitter/X Feed': P({
    s: 'Design the home timeline for a Twitter-like service with 250M daily users. Peak timeline traffic is 20,000 req/s, 95% of which are timeline reads; posts arrive at about 1,000/s. Average users have 200 followers, but a few celebrities have 50M. Timelines must load with p95 under 200 ms and new posts should appear within seconds for most followers.',
    h: 'Precompute timelines into a cache on write (fan-out), but keep celebrities out of fan-out and merge them in at read time.',
    ref: 'Feeds are built either by fan-out-on-write (push post ids into each follower\'s cached timeline) or fan-out-on-read (gather and merge at request time). Push makes reads cheap but explodes for celebrity accounts; pull is cheap to write but slow to read. Production systems use a hybrid: push for normal users, pull for high-follower accounts, with a durable log decoupling write fan-out from the request path.',
    rps: 20000, read: 0.95, req: ['feed-service', 'redis', 'event-stream', 'cassandra'],
    reqs: [
      ['Serve 20,000 req/s at peak', T(20000), 25],
      ['Timelines are read from a cache in front of storage', path('feed-service', 'redis', 'cassandra'), 20],
      ['Fan-out runs asynchronously off a durable log', path('event-stream', 'worker'), 20],
      ['Follow graph lives in a graph store', has('graph-store'), 10],
      ['p95 latency under 200 ms', p95(200), 10],
      ['Stay within $B/month', B, 15],
    ],
    sol: [['c', 'mobile-client', 0], ['cdn', 'cdn', 1], ['lb', 'load-balancer', 2], ['gw', 'api-gateway', 3], ['feed', 'feed-service', 4, 4],
      ['cache', 'redis', 5, 1, -1], ['db', 'cassandra', 6, 1, -1], ['log', 'event-stream', 5, 1, 1, { partitions: '48', rf: '3' }], ['fan', 'worker', 6, 4, 1], ['graph', 'graph-store', 7, 1, 1], ['rank', 'ranking-service', 7, 1, 2], ['media', 'object-storage', 2, 1, 2]],
    e: 'c>cdn cdn>lb lb>gw gw>feed feed>cache cache>db feed>log log>fan fan>graph fan>rank cdn>media',
    x: `Requirements: home timeline reads dominate (95% of 20,000 req/s), posts are ~1,000/s, freshness within seconds is fine (eventual consistency), and p95 must stay under 200 ms. Estimate: 250M DAU × ~20 timeline loads/day ≈ 60k/s average globally; we design one region's 20k/s peak. Storing 800 post ids per timeline × 8 bytes × 250M users ≈ 1.6 TB of hot cache, which shards cleanly across a Redis cluster.

API: GET /timeline?cursor= returns post ids + hydrated posts; POST /tweets writes the post and returns immediately. Data model: tweets(id snowflake, author_id, body, media_url, created_at) in Cassandra partitioned by author; timeline:{user_id} as a capped Redis list of tweet ids; follows(follower, followee) in a graph store.

HLD: the CDN serves media and absorbs cacheable reads (only ~14.5% of requests reach origin ≈ 2,900 req/s). Load balancer and API gateway (auth, rate limits) route to 4 feed-service replicas (3,200 req/s capacity). The feed service reads timelines from Redis (90% hit), so Cassandra only sees cache misses and writes. Writes are published to a 48-partition, RF=3 event stream; fan-out workers read the follower list from the graph store and push ids into followers' timelines, with a ranking service ordering candidates.

Deep dive — celebrities: pushing a 50M-follower post means 50M writes. We mark accounts above ~100k followers as "pull" accounts: their posts are not fanned out; at read time the feed service merges the user's cached timeline with recent posts from the few celebrities they follow. Deep dive — freshness vs cost: fan-out lag is the stream consumer lag; partitioning by author keeps per-author ordering.

Trade-offs an interviewer will probe: cache memory cost vs read latency (only keep timelines for active users and rebuild cold ones on demand), hot partitions for celebrity reads (replicate their recent posts in Redis), and failure modes — if fan-out lags, timelines are stale but reads still succeed, which is the right availability-over-consistency choice for a feed.`,
    br: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['feed', 'feed-service', 2, 4], ['db', 'cassandra', 3]],
    be: 'c>lb lb>feed feed>db',
  }),

  Instagram: P({
    s: 'Design Instagram for 500M daily users. Peak API traffic is 15,000 req/s with 90% reads (feed, profiles, images); uploads are about 300 photos/s, each needing 4 resized renditions. Images must be served from the edge, uploads must never block on image processing, and the feed should be precomputed. Keep p95 for API calls under 300 ms.',
    h: 'Upload originals straight to object storage, resize asynchronously from a queue, serve every rendition through a CDN, and precompute feeds into Redis.',
    ref: 'Photo platforms split the write path (upload, durable original, async processing) from the read path (CDN-served renditions, cached feed). Presigned URLs let clients upload directly to blob storage so app servers never stream bytes. Feed generation follows the same push/pull hybrid as Twitter; metadata lives in a sharded relational or wide-column store.',
    rps: 15000, read: 0.9, req: ['cdn', 'object-storage', 'queue', 'image-processor', 'redis'],
    reqs: [
      ['Serve 15,000 req/s at peak', T(15000), 20],
      ['Images are resized asynchronously behind a queue', path('queue', 'image-processor', 'object-storage'), 20],
      ['Uploads use presigned URLs to object storage', cfg('object-storage', 'presigned', 'Enabled'), 15],
      ['Feed is served from a cache', path('feed-service', 'redis'), 15],
      ['p95 latency under 300 ms', p95(300), 15],
      ['Stay within $B/month', B, 15],
    ],
    sol: [['c', 'mobile-client', 0], ['cdn', 'cdn', 1], ['lb', 'load-balancer', 2], ['gw', 'api-gateway', 3], ['feed', 'feed-service', 4, 2, -1], ['up', 'upload-service', 4, 1, 1],
      ['cache', 'redis', 5, 1, -1], ['db', 'cassandra', 6, 1, -1], ['q', 'queue', 5, 1, 1, { dlq: 'Enabled', retry: 'Enabled' }], ['img', 'image-processor', 6, 12, 1], ['blob', 'object-storage', 7, 1, 1, { presigned: 'Enabled' }], ['graph', 'graph-store', 7, 1, -1]],
    e: 'c>cdn cdn>lb lb>gw gw>feed gw>up feed>cache cache>db cache>graph up>q q>img img>blob cdn>blob',
    x: `Requirements: upload photos with captions, view a home feed and profiles, follow users, and serve images fast worldwide. Non-functional: highly available reads, eventual consistency for feeds, durable originals (never lose a photo), and p95 < 250 ms for API calls.

Estimates: 300 uploads/s × ~3 MB original ≈ 78 TB/day of originals before renditions, so blob storage is the only sane home. The CDN absorbs ~90% of reads; with readRatio 0.9 only 19% of 15,000 req/s ≈ 2,850 req/s reaches origin. Half goes to two feed-service replicas (1,600 capacity) and half to the upload service; image work is ~1,400 jobs/s at the simulator's rate, so 12 image processors (960/s each batch) keep up — in reality each upload fans into 4 resize tasks.

API: POST /media → returns a presigned PUT URL; client uploads directly; POST /posts {media_id, caption} commits metadata and enqueues processing. GET /feed?cursor=, GET /users/{id}/posts. Data model: posts(post_id, user_id, media_key, caption, created_at) in Cassandra partitioned by user_id; follows in a graph store; feed:{user_id} lists in Redis.

HLD: CDN → LB → API gateway → feed service (cache-first, Cassandra on miss) and upload service. The upload service enqueues a job with retries and a DLQ so a corrupt image never blocks the queue; image processors write 150px/320px/640px/1080px renditions back to object storage, which the CDN serves with long TTLs and versioned keys.

Deep dives: (1) Presigned uploads keep 3 MB bodies off app servers. (2) Feed fan-out mirrors Twitter: push for normal users, pull for celebrities. (3) Hot images — viral posts are entirely CDN hits; origin shield prevents thundering herds. Trade-offs: storing 4 renditions costs storage but saves on-the-fly resize CPU; eventual consistency means a new post may take seconds to show in followers' feeds, which users tolerate.`,
    br: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 6], ['img', 'image-processor', 3, 2], ['db', 'postgres', 4]],
    be: 'c>lb lb>app app>img img>db',
  }),

  YouTube: P({
    s: 'Design YouTube. Viewers generate 30,000 req/s at peak (manifests, segments, metadata), 97% reads; creators upload ~500 hours of video per minute. Every upload must be transcoded into 5 bitrate ladders and packaged for HLS/DASH. Playback must start fast worldwide and transcoding must never slow down viewing.',
    h: 'Two pipelines: an async upload → queue → transcoder → packager → object storage pipeline, and a read path where the CDN serves almost every segment.',
    ref: 'Video platforms separate ingestion from delivery. Uploads land in blob storage, are chunked, transcoded in parallel into an adaptive bitrate ladder, and packaged into HLS/DASH manifests. Viewers fetch small segments from CDN edges; the origin only sees cache misses and metadata calls. Adaptive bitrate lets the player switch quality as bandwidth changes.',
    rps: 30000, read: 0.97, req: ['cdn', 'object-storage', 'queue', 'transcoder', 'manifest-generator'],
    reqs: [
      ['Serve 30,000 req/s at peak', T(30000), 20],
      ['Uploads are transcoded asynchronously', path('upload-service', 'queue', 'transcoder', 'object-storage'), 20],
      ['Segments are served through a CDN from object storage', path('cdn', 'object-storage'), 15],
      ['Playback manifests are generated', has('manifest-generator'), 10],
      ['Video metadata reads are cached', path('redis', 'mysql'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['cdn', 'cdn', 1, 1, 0, { originShield: 'Enabled', ttl: '1d' }], ['lb', 'load-balancer', 2], ['gw', 'api-gateway', 3], ['meta', 'app-server', 4, 3, -1], ['cache', 'redis', 5, 1, -1], ['db', 'mysql', 6, 1, -1],
      ['up', 'upload-service', 4, 1, 1], ['q', 'queue', 5, 1, 1, { dlq: 'Enabled' }], ['chunk', 'chunking-service', 6, 3, 1], ['tx', 'transcoder', 7, 50, 1], ['pkg', 'manifest-generator', 8, 1, 1], ['blob', 'object-storage', 9, 1, 0], ['search', 'elasticsearch', 7, 1, -1]],
    e: 'c>cdn cdn>blob cdn>lb lb>gw gw>meta gw>up meta>cache cache>db cache>search up>q q>chunk chunk>tx tx>pkg pkg>blob',
    x: `Requirements: upload, transcode, and stream video at many qualities; browse/search metadata; view counts. Non-functional: playback start under ~2 s worldwide, extremely high read:write ratio, durability of originals, and ingestion must never affect playback.

Estimates: 500 h/min of uploads ≈ 30,000 min of video each minute; at 5 renditions that is a large but embarrassingly parallel transcoding farm (we chunk videos into 4-second pieces so one long upload uses many transcoders at once). Viewers: 30k req/s with 97% reads; the CDN with origin shield absorbs ~90% of reads, so only ~(0.1×0.97+0.03) ≈ 12.7% ≈ 3,800 req/s reach origin, split between object storage and the API tier.

API: POST /videos (returns a presigned upload URL and video_id), GET /videos/{id} (metadata + manifest URL), GET /videos/{id}/manifest.m3u8, segment GETs served directly from CDN. Data model: videos(video_id, owner, title, status, duration, renditions) in sharded MySQL, cached in Redis; search documents in a search index; segments as immutable objects keyed by video/rendition/segment.

HLD: read path — client → CDN (1-day TTL, origin shield) → object storage for segments; metadata calls go CDN → LB → gateway → 3 metadata servers → Redis → MySQL/search. Write path — upload service → queue (DLQ for poison files) → chunking service → 50 transcoders → manifest generator → object storage. The transcoder count is the knob you scale with upload volume; it never touches the viewing path.

Deep dives: adaptive bitrate (player picks among 240p–1080p ladders per segment), popular vs long-tail content (pre-warm the CDN for trending videos, let long tail miss to origin), and view counting (aggregate via a stream, not row updates). Trade-offs: storing every rendition is expensive but avoids just-in-time transcoding latency; long-tail videos could store fewer renditions and transcode on demand.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 8], ['tx', 'transcoder', 3, 4], ['blob', 'object-storage', 4]],
    be: 'c>lb lb>app app>tx tx>blob',
  }),

  Netflix: P({
    s: 'Design Netflix for 200M subscribers. Peak control-plane traffic (browse, personalised rows, playback licences) is 25,000 req/s with 95% reads, while video bytes come from edge caches. The catalogue changes slowly but rows are personalised per member. A full regional outage must not stop playback.',
    h: 'Keep video on the CDN, serve personalised rows from a cache backed by a wide-column store, precompute recommendations offline, and add a standby region.',
    ref: 'Netflix separates the control plane (APIs, personalisation, licensing, running in the cloud) from the data plane (Open Connect appliances caching encoded files inside ISPs). Because the catalogue is known in advance, content is pre-positioned at the edge overnight. Personalisation is computed by offline/nearline ranking jobs and cached; Cassandra with multi-region replication backs member state, and the system is built to survive region loss.',
    rps: 25000, read: 0.95, req: ['cdn', 'cassandra', 'redis', 'ranking-service', 'dr-region'],
    reqs: [
      ['Serve 25,000 req/s at peak', T(25000), 20],
      ['Personalised rows come from cache before Cassandra', path('ranking-service', 'redis', 'cassandra'), 20],
      ['Video is served from CDN edges backed by object storage', path('cdn', 'object-storage'), 15],
      ['Survive a region outage with an active-active region', cfg('dr-region', 'mode', 'Active-active'), 15],
      ['DNS steers members to healthy regions', has('dns'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['dns', 'dns', 1], ['cdn', 'cdn', 2, 1, 0, { ttl: '1y (versioned assets)', originShield: 'Enabled' }], ['lb', 'load-balancer', 3, 1, 0, { healthChecks: 'Enabled' }], ['gw', 'api-gateway', 4], ['rank', 'ranking-service', 5, 6],
      ['cache', 'redis', 6], ['db', 'cassandra', 7, 1, 0, { rf: '3' }], ['blob', 'object-storage', 3, 1, 2], ['tx', 'transcoder', 2, 2, 3], ['etl', 'batch-job', 5, 1, 2], ['dw', 'data-warehouse', 6, 1, 2], ['dr', 'dr-region', 8, 1, 1, { mode: 'Active-active', rpo: '1 min', rto: '1 min' }]],
    e: 'c>dns dns>cdn cdn>blob cdn>lb lb>gw gw>rank rank>cache cache>db tx>blob etl>dw dw>cache',
    x: `Requirements: browse a personalised home page, search, start playback with a licence, and stream with adaptive bitrate. Non-functional: playback must start in a couple of seconds, streams must not stall, and a full cloud region failing must not interrupt members.

Estimates: 200M members, ~25k req/s control-plane peak in our slice. Video itself is the vast majority of bytes (~15% of global downstream internet at peak), so it must never touch the origin path; catalogue files are pre-positioned on edge caches off-peak. The CDN absorbs ~90% of cacheable reads, so ~14.5% (~3,600 req/s) flows to origin, half to object storage and half to the API tier — 1,800 req/s across 6 ranking-service replicas (3,600 capacity) at 50% headroom for failover.

API: GET /home (rows of titles for the member/profile), GET /titles/{id}, POST /playback/{id} (returns licence + manifest URL with CDN host), heartbeat events for bookmarks. Data model: viewing history and bookmarks in Cassandra (partition by profile_id), precomputed rows in Redis keyed by profile, catalogue metadata versioned and cached.

HLD: DNS steers clients to a healthy region; the CDN serves art and video from object storage (versioned, 1-year TTL); the LB (health checks on) and API gateway route to ranking/personalisation services which read precomputed rows from Redis, falling back to Cassandra. Offline, transcoders encode each title into per-title-optimised ladders, and batch jobs train/score recommendations into a warehouse and push results into the cache.

Deep dives: (1) Active-active regions with Cassandra multi-region replication: if us-east fails, DNS shifts members and the other region already has state (RPO ~1 min). (2) Graceful degradation — if personalisation is down, serve popular-in-country rows. (3) Chaos engineering continuously verifies failover. Trade-offs: active-active doubles the control-plane bill but removes regional SPOFs; precomputed recommendations are slightly stale but make the home page a cheap cache read.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['rank', 'ranking-service', 2, 6], ['db', 'postgres', 3], ['blob', 'object-storage', 4]],
    be: 'c>lb lb>rank rank>db db>blob',
  }),

  Uber: P({
    s: 'Design Uber\'s ride matching. 2M active drivers send a GPS update every 4 seconds, and riders request ~2,000 trips/s at peak; combined traffic is 12,000 req/s to our region. A rider must be matched to a nearby driver within 2 seconds, and a driver must never be assigned to two trips. Trip and payment state must be durable.',
    h: 'Location updates go through WebSockets into a geo index; matching queries the geo index and commits the trip in a transactional database; payments go out through a payment gateway asynchronously.',
    ref: 'Ride-hailing needs a high write-rate spatial index (geohash/H3 cells or quadtrees held in memory) for "drivers near me" queries, plus a strongly consistent store for trip state so one driver cannot be double-booked (conditional updates or row locks). Persistent connections push offers to drivers. Payments, receipts and analytics run asynchronously off an event stream.',
    rps: 12000, read: 0.5, req: ['websocket-gateway', 'geo-index', 'postgres', 'event-stream'],
    reqs: [
      ['Handle 12,000 req/s at peak', T(12000), 20],
      ['Driver locations flow over WebSockets into a geo index', path('websocket-gateway', 'geo-index'), 20],
      ['Trips are committed in a strongly consistent database', path('app-server', 'postgres'), 15],
      ['Postgres has a synchronous standby', cfg('postgres', 'role', 'Primary + sync standby'), 15],
      ['Payments are charged asynchronously', path('event-stream', 'worker', 'payment-gateway'), 15],
      ['Stay within $B/month', B, 15],
    ],
    sol: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1, 1, 0, { healthChecks: 'Enabled' }], ['ws', 'websocket-gateway', 2, 4, -1], ['geo', 'geo-index', 3, 1, -1], ['gw', 'api-gateway', 2, 1, 1], ['match', 'app-server', 3, 14, 1],
      ['db', 'postgres', 4, 1, 1, { role: 'Primary + sync standby', autoFailover: 'Enabled' }], ['log', 'event-stream', 4, 1, 2], ['pay', 'worker', 5, 6, 2], ['pg', 'payment-gateway', 6, 4, 2], ['note', 'notification-service', 5, 2, 3], ['push', 'push-provider', 6, 1, 3]],
    e: 'c>lb lb>ws lb>gw ws>geo gw>match match>geo match>db match>log log>pay pay>pg log>note note>push',
    x: `Requirements: riders request rides and see ETAs, drivers stream location and accept offers, trips progress through states (requested → accepted → in-progress → completed), and riders are charged at the end. Non-functional: match within ~2 s, no double-assignment of a driver, durable trip/payment records, and high availability.

Estimates: 2M drivers / 4 s ≈ 500k location writes/s globally; our region slice is ~6,000/s plus 6,000/s of rider/app calls. Location updates are tiny and only the latest matters, so they live in memory in a geo index (H3 cells → driver ids), not in the trip database. Half of 12k goes to 4 WebSocket gateways (8,000 capacity); the other half reaches 14 matching servers (7,000 capacity).

API: WS /driver/stream (location in, offers out), POST /trips {pickup, dropoff} → trip_id, POST /trips/{id}/accept (driver), GET /trips/{id}. Data model: trips(trip_id, rider_id, driver_id, state, fare, version) in Postgres; driver_state(driver_id, status) with a conditional update "set status=busy where status=available" to prevent double booking; location only in the geo index with a short TTL.

HLD: LB with health checks → WebSocket gateways (drivers) → geo index; rider requests → API gateway → matching service, which queries nearby available drivers from the geo index, ranks by ETA, offers to one driver at a time, and commits the assignment transactionally in Postgres (primary + sync standby, automatic failover). Trip events are published to an event stream consumed by payment workers (charging via the payment gateway with idempotency keys) and notifications (push provider).

Deep dives: geo sharding by city/cell to keep hot cities isolated; surge pricing computed from supply/demand per cell in a stream job; driver offer timeouts and fallback to the next candidate. Trade-offs: in-memory locations can be lost on crash, but drivers resend every 4 s so the index self-heals; strong consistency is reserved for the assignment, where correctness matters.`,
    br: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 12], ['db', 'postgres', 3], ['pg', 'payment-gateway', 4]],
    be: 'c>lb lb>app app>db app>pg',
  }),

  Ticketmaster: P({
    s: 'Design Ticketmaster for a stadium on-sale: 70,000 seats, 2M fans arrive in the first minute, about 50,000 req/s. Seats must never be sold twice, holds expire after 10 minutes, and payment confirmation is slow (~400 ms). The site must stay up for everyone, even those who will not get a ticket.',
    h: 'Put a virtual waiting room in front to admit users at a rate the booking core can handle, hold seats with short-TTL reservations, and confirm through the payment gateway asynchronously.',
    ref: 'Flash sales are an admission-control problem. A waiting room absorbs the spike and admits users at a fixed rate; the booking core uses strongly consistent seat state (conditional updates or row locks) and time-boxed holds so abandoned carts release seats. Payments are idempotent and decoupled via a queue, and the event page itself is cached at the edge.',
    rps: 50000, read: 0.9, req: ['waiting-room', 'postgres', 'queue', 'payment-gateway'],
    reqs: [
      ['Absorb 50,000 req/s without overload', T(50000), 20],
      ['Fans pass through a waiting room before booking', path('waiting-room', 'app-server', 'postgres'), 20],
      ['Seat holds are committed in a strongly consistent primary', cfg('postgres', 'role', 'Primary + sync standby'), 15],
      ['Payments are processed asynchronously behind a queue', path('queue', 'worker', 'payment-gateway'), 15],
      ['Event pages are served from the CDN', has('cdn'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['cdn', 'cdn', 1, 1, 0, { ttl: '60s' }], ['wr', 'waiting-room', 2], ['lb', 'load-balancer', 3], ['app', 'app-server', 4, 20], ['hold', 'redis', 5, 1, -1, { ttl: '5m' }], ['db', 'postgres', 6, 1, -1, { role: 'Primary + sync standby', autoFailover: 'Enabled' }],
      ['q', 'queue', 5, 1, 1, { dlq: 'Enabled', retry: 'Enabled' }], ['pay', 'worker', 6, 24, 1], ['pg', 'payment-gateway', 7, 8, 1], ['note', 'email-provider', 7, 5, 2]],
    e: 'c>cdn cdn>wr wr>lb lb>app app>hold hold>db app>q q>pay pay>pg pay>note',
    x: `Requirements: browse events, pick or auto-assign seats, hold them for 10 minutes, pay, and receive tickets. Non-functional: zero double-sells (correctness beats availability for the seat itself), fairness, and the site must not fall over under a 50k req/s spike.

Estimates: 2M fans for 70,000 seats means ~97% will leave without tickets; there is no point letting all of them hit the database. The CDN caches the event page (60 s TTL) so only ~19% of requests (≈9,500 req/s) reach the waiting room, which admits users at a controlled rate into 20 booking servers (10,000 capacity — we size for what the waiting room lets through).

API: GET /events/{id} (cached), POST /events/{id}/holds {seat_ids} → hold_id with expiry, POST /holds/{id}/checkout {payment_token, idempotency_key}, GET /orders/{id}. Data model: seats(event_id, seat_id, status, hold_id, hold_expires_at, version) in Postgres; orders(order_id, hold_id, status, payment_ref).

HLD: CDN → virtual waiting room (issues signed admission tokens) → LB → booking servers. A hold is a single conditional UPDATE ... WHERE status='available' on the Postgres primary with a synchronous standby, so a seat can never be held twice even across failover. Hot seat-map reads are served from Redis with short TTLs. Checkout enqueues a payment job (retries + DLQ); workers call the payment gateway with idempotency keys, then mark seats sold and email tickets.

Deep dives: hold expiry via a sweeper or lazy check on hold_expires_at; bots handled by waiting-room tokens and rate limits; fairness by randomising queue position at open. Trade-offs: the waiting room adds user-visible delay but turns an outage into a queue; strong consistency on seats limits write throughput, which is fine because the waiting room caps it.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 16], ['db', 'postgres', 3], ['pg', 'payment-gateway', 4]],
    be: 'c>lb lb>app app>db app>pg',
  }),

  Stripe: P({
    s: 'Design a Stripe-like payments API. Merchants send 4,000 req/s at peak (charges, refunds, lookups). Every charge must be recorded exactly once in a double-entry ledger even if the merchant retries, and calls to card networks take ~400 ms. Merchants receive webhooks for every state change, and a full audit trail is required.',
    h: 'Gateway with auth and rate limits, idempotency keys stored before processing, a ledger as the source of truth, card network calls through a queue, and an audit log.',
    ref: 'Payment APIs rely on idempotency keys: the first request with a key is processed and its result stored; retries return the stored result. Money movement is recorded in an append-only double-entry ledger where every transaction debits and credits balancing accounts. External processor calls are slow and flaky, so they are wrapped with retries, timeouts and reconciliation; state changes are emitted as events that drive webhooks.',
    rps: 4000, read: 0.4, req: ['api-gateway', 'ledger', 'queue', 'payment-gateway', 'audit-log'],
    reqs: [
      ['Serve 4,000 req/s at peak', T(4000), 20],
      ['Charges are written to a ledger', path('app-server', 'ledger'), 20],
      ['Merchant traffic is rate-limited at the gateway', cfg('api-gateway', 'rateLimit', 'Enabled'), 15],
      ['Card-network calls are async with a dead-letter queue', cfg('queue', 'dlq', 'Enabled'), 15],
      ['Every change lands in an audit log', has('audit-log'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['gw', 'api-gateway', 1, 1, 0, { rateLimit: 'Enabled', auth: 'Enabled' }], ['lb', 'load-balancer', 2, 1, 0, { healthChecks: 'Enabled' }], ['api', 'app-server', 3, 10], ['idem', 'redis', 4, 1, -1, { strategy: 'Write-through', ttl: 'None' }], ['db', 'postgres', 5, 1, -1, { role: 'Primary + sync standby' }],
      ['ledger', 'ledger', 4, 2, 0], ['audit', 'audit-log', 5, 1, 0], ['q', 'queue', 4, 1, 1, { dlq: 'Enabled', retry: 'Enabled' }], ['pw', 'worker', 5, 8, 1], ['pg', 'payment-gateway', 6, 6, 1], ['hook', 'egress-proxy', 6, 1, 2]],
    e: 'c>gw gw>lb lb>api api>idem idem>db api>ledger ledger>audit api>q q>pw pw>pg pw>hook',
    x: `Requirements: create charges, refunds and payouts; retrieve objects; deliver webhooks; maintain balances. Non-functional: exactly-once financial effect under retries, strong consistency for money, full auditability, and 99.99%+ availability for the API.

Estimates: 4,000 req/s, ~40% reads. 10 API servers (5,000 capacity) leave headroom. One third of API traffic (~1,330 req/s) is money-moving and goes to the card network via a queue; at ~400 ms per call we need many concurrent workers — 8 workers and a 6-way payment-gateway pool (1,800 capacity).

API: POST /v1/charges with Idempotency-Key header, POST /v1/refunds, GET /v1/charges/{id}; webhooks POSTed to merchant URLs with signatures. Data model: idempotency(key, merchant_id, request_hash, response, status) — written before work starts; charges(id, merchant, amount, currency, state, version) in Postgres; ledger_entries(txn_id, account, debit, credit) append-only, each transaction balanced to zero; audit records for every mutation.

HLD: API gateway (auth + per-merchant rate limit) → LB → API servers. The API server checks/claims the idempotency key (cache backed by Postgres with a sync standby), writes a pending charge, appends ledger entries, and enqueues the processor call. Workers call the card network through the payment gateway, update state, and emit webhooks through an egress proxy (static IPs, retries with backoff). Failed jobs go to the DLQ for reconciliation.

Deep dives: (1) Idempotency — key + request hash prevents a retry with a different body. (2) Unknown outcomes (timeout from the processor) are resolved by reconciliation against settlement files, never by blind retry. (3) Ledger invariants — sum of all entries is zero; balances are derived. Trade-offs: synchronous replication adds write latency but guarantees no lost money on failover; async processing means the charge API may return "pending" and rely on webhooks.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['api', 'app-server', 2, 10], ['db', 'postgres', 3], ['pg', 'payment-gateway', 4, 6]],
    be: 'c>lb lb>api api>db api>pg',
  }),

  Slack: P({
    s: 'Design Slack for 20M daily users across 500k workspaces. At peak there are 10M open connections and 15,000 req/s of API calls (send message, history, search), 80% reads. Messages must appear in order within a channel for all online members within 500 ms, and history must be searchable.',
    h: 'WebSocket gateways hold connections, a session registry maps users to gateways, messages are persisted then fanned out via pub/sub, and an indexer feeds search.',
    ref: 'Chat systems persist each message (ordered per channel) and then fan it out to connected members. A session/connection registry tells the fan-out tier which gateway holds each user; pub/sub decouples senders from gateways. History is paginated from a partitioned store, and search is a separate index fed asynchronously.',
    rps: 15000, read: 0.8, req: ['websocket-gateway', 'session-registry', 'pubsub', 'cassandra', 'elasticsearch'],
    reqs: [
      ['Serve 15,000 req/s at peak', T(15000), 20],
      ['Messages fan out through pub/sub to WebSocket gateways', path('pubsub', 'websocket-gateway'), 20],
      ['Connections are tracked in a session registry', has('session-registry'), 15],
      ['Search is indexed asynchronously', path('search-indexer', 'elasticsearch'), 15],
      ['History reads are cached', path('redis', 'cassandra'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 1, 0, { healthChecks: 'Enabled', algorithm: 'Least Connections' }], ['ws', 'websocket-gateway', 2, 4, -1], ['reg', 'session-registry', 3, 1, -1], ['gw', 'api-gateway', 2, 1, 1], ['msg', 'app-server', 3, 16, 1],
      ['cache', 'redis', 4, 1, 0], ['db', 'cassandra', 5, 1, 0], ['ps', 'pubsub', 4, 1, 1], ['fan', 'websocket-gateway', 5, 2, 1], ['idx', 'search-indexer', 4, 10, 2], ['es', 'elasticsearch', 5, 2, 2], ['note', 'notification-service', 6, 2, 1]],
    e: 'c>lb lb>ws lb>gw ws>reg gw>msg msg>cache cache>db msg>ps ps>fan ps>note msg>idx idx>es',
    x: `Requirements: send and receive channel/DM messages in real time, load history, search, presence and notifications for offline users. Non-functional: per-channel ordering, delivery to online members within 500 ms, durability, and workspace isolation.

Estimates: 10M concurrent sockets at ~50k per gateway host means hundreds of hosts globally; in our slice, half of 15k req/s (7,500) are connection events onto 4 gateways (8,000 capacity). The other 7,500 API calls hit 16 message servers (8,000 capacity). Messages: ~1 KB each; a 20M-user workspace base produces billions per day, so history goes in Cassandra partitioned by (channel_id, time bucket).

API: WS /connect (events in/out), POST /chat.postMessage {channel, text, client_msg_id}, GET /conversations.history?channel&cursor, GET /search.messages?q. Data model: messages(channel_id, bucket, ts, user_id, text) clustered by ts; channel_members; session registry user_id → gateway_id.

HLD: LB (least connections) spreads sockets across WebSocket gateways, which register users in the session registry. Message servers assign a per-channel sequence, write to Cassandra (cache in front for hot channels), then publish to pub/sub; fan-out gateways look up members' connections and push. Offline members get a push via the notification service. An indexer writes into a 2-node search cluster, scoped by workspace for ACLs.

Deep dives: ordering — a per-channel sequence from the owning shard; client_msg_id deduplicates retries. Large channels — fan-out by gateway, not by user, so a 50k-member channel becomes one publish per gateway. Trade-offs: search lags writes by seconds (acceptable), and workspace sharding isolates noisy enterprise customers but complicates cross-workspace shared channels.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['msg', 'app-server', 2, 16], ['db', 'postgres', 3, 3]],
    be: 'c>lb lb>msg msg>db',
  }),

  'Google Drive': P({
    s: 'Design Google Drive for 1B users. Metadata API traffic peaks at 10,000 req/s (list folders, open, share), 85% reads, and users upload ~2,000 files/s, some several GB. Uploads must resume after network drops, only changed chunks should sync, and file versions must be kept. Sharing permissions must be strongly consistent.',
    h: 'Chunk files and upload chunks directly to object storage (with versioning); keep metadata and ACLs in a relational store with a cache; notify other devices via an event stream.',
    ref: 'File sync services split files into content-addressed chunks (e.g. 4 MB, hashed) so resumable uploads and delta sync only transfer changed chunks, and identical chunks are deduplicated. Blobs live in object storage; a metadata service tracks files, versions, chunk lists and ACLs in a strongly consistent database. Change notifications let other clients pull deltas.',
    rps: 10000, read: 0.85, req: ['chunking-service', 'object-storage', 'postgres', 'redis', 'event-stream'],
    reqs: [
      ['Serve 10,000 req/s at peak', T(10000), 20],
      ['Uploads are chunked into object storage', path('chunking-service', 'object-storage'), 20],
      ['Object storage keeps versions', cfg('object-storage', 'versioning', 'Enabled'), 15],
      ['Metadata reads are cached in front of Postgres', path('app-server', 'redis', 'postgres'), 15],
      ['Other devices are notified of changes', path('event-stream', 'notification-service'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 1, 0, { healthChecks: 'Enabled' }], ['gw', 'api-gateway', 2, 2], ['meta', 'app-server', 3, 12, -1], ['cache', 'redis', 4, 1, -1], ['db', 'postgres', 5, 1, -1, { role: 'Primary + sync standby', pitr: 'Enabled' }], ['rr', 'read-replica', 6, 1, -1],
      ['up', 'upload-service', 3, 4, 1], ['chunk', 'chunking-service', 4, 13, 1], ['blob', 'object-storage', 5, 1, 1, { versioning: 'Enabled', presigned: 'Enabled', lifecycle: 'Enabled' }], ['log', 'event-stream', 4, 1, 2], ['note', 'notification-service', 5, 3, 2], ['auth', 'auth-service', 1, 1, 2]],
    e: 'c>lb lb>gw gw>meta gw>up meta>cache cache>db cache>rr up>chunk chunk>blob meta>log log>note',
    x: `Requirements: upload/download files of any size, folders, sharing with users and links, versions, and sync across devices. Non-functional: durability (11 nines on blobs), resumable uploads, strongly consistent permissions, and efficient sync bandwidth.

Estimates: 2,000 files/s × average 2 MB ≈ 350 TB/day new data before dedup. Metadata: 10k req/s, half to the metadata tier (5,000 req/s over 12 servers = 6,000 capacity) and half to the upload tier (5,000 req/s over 4 upload services and 13 chunkers ≈ 5,200 capacity). Redis absorbs most metadata reads; only ~23.5% of reads/writes reach Postgres and its replica.

API: POST /files (create, returns upload session), PUT /uploads/{session}/chunks/{n} (resumable), POST /uploads/{session}/commit {chunk_hashes}, GET /files/{id}/content, GET /changes?cursor, POST /files/{id}/permissions. Data model: files(file_id, owner, parent_id, name, head_version), versions(file_id, version, chunk_list), chunks(hash, size, location) deduplicated, acl(file_id, principal, role).

HLD: LB → API gateway → metadata servers (Redis cache, Postgres primary + sync standby with PITR, read replica for listing) and upload services → chunking service → object storage with versioning and lifecycle rules (old versions to colder classes). Commits publish change events to a stream; the notification service tells other devices to fetch deltas via /changes.

Deep dives: content-defined chunking keeps a small edit from shifting every chunk; deduplication by chunk hash saves space; conflicts resolved by creating a "conflicted copy" rather than silently overwriting. Permission checks are on the strongly consistent path. Trade-offs: chunk metadata overhead vs dedup gains; dedup across users leaks existence information, so many systems only dedup within a user.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 20], ['blob', 'object-storage', 3], ['db', 'postgres', 3, 1, 1]],
    be: 'c>lb lb>app app>blob app>db',
  }),

  'Search Autocomplete': P({
    s: 'A search box sends a request on every keystroke: 40,000 req/s at peak, 99% reads, and suggestions must return within 75 ms p95. Suggestions are the top 10 completions per prefix, ranked by popularity over the last week. Query logs arrive continuously and the ranking can be up to an hour stale.',
    h: 'Serve precomputed prefix → top-10 lists from cache at the edge; rebuild them offline from query logs instead of querying a database per keystroke.',
    ref: 'Autocomplete precomputes a trie or prefix → top-k map, refreshed periodically from aggregated query logs, and serves it from memory. Because prefixes follow a heavy-tail distribution, CDN and in-memory caching absorb most traffic. Client-side debouncing and caching cut request volume further. Freshness is traded for latency: the ranking is rebuilt hourly rather than updated per query.',
    rps: 40000, read: 0.99, req: ['cdn', 'redis', 'event-stream', 'stream-processor'],
    reqs: [
      ['Serve 40,000 req/s at peak', T(40000), 25],
      ['p95 under 75 ms', p95(75), 20],
      ['Suggestions are served from cache', path('cdn', 'app-server', 'redis'), 20],
      ['Query logs are aggregated from a stream', path('event-stream', 'stream-processor'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['cdn', 'cdn', 1, 1, 0, { ttl: '5m' }], ['lb', 'load-balancer', 2], ['app', 'app-server', 3, 10], ['cache', 'redis', 4], ['log', 'event-stream', 4, 1, 1], ['agg', 'stream-processor', 5, 1, 1], ['dw', 'mongodb', 5], ['build', 'batch-job', 6, 1, 1]],
    e: 'c>cdn cdn>lb lb>app app>cache cache>dw app>log log>agg build>dw',
    x: `The read path is client → CDN → LB → suggestion servers → Redis. With 99% reads and a 90% CDN hit rate only ~10.9% (~4,360 req/s) reaches origin, handled by 10 app servers (5,000 capacity). Redis holds prefix → top-10 lists, so the suggestion service never computes anything at request time.

Latency: the slowest path is CDN 10 + LB 1 + app 20 + stream 5 + aggregator 10 = 46 ms, so p95 ≈ 69 ms under the 75 ms target. The read path (CDN → app → Redis → store) is 38 ms.

Write path: servers emit query events to a stream; a stream processor keeps rolling counts, and an hourly batch job applies time decay with time decay, builds the prefix map (top 10 per prefix up to ~20 chars), and loads it into the store that backs Redis. Interviewers probe: trie vs flat prefix map (flat map is easier to shard and cache), handling offensive terms (filter list in the build job), personalisation (blend a small per-user list at the client), and trending terms (a short-window stream job can boost them between hourly rebuilds).`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 20], ['es', 'elasticsearch', 3, 10]],
    be: 'c>lb lb>app app>es',
  }),

  'Full-Text Search': P({
    s: 'An e-commerce site needs full-text product search: 6,000 searches/s at peak with p95 under 200 ms, over 50M products. Product updates (price, stock, description) arrive at 1,500/s from the catalogue database and should be searchable within a minute. Searching must not load the transactional database.',
    h: 'Stream changes from the database into an indexer that writes a replicated search index; queries go only to the index.',
    ref: 'Full-text search uses an inverted index (term → posting list) sharded across nodes and replicated for read throughput. The system of record stays in a transactional database; change-data-capture streams updates to an indexer, giving near-real-time search with eventual consistency. Query nodes score with BM25 and can cache popular queries.',
    rps: 6000, read: 0.8, req: ['elasticsearch', 'search-indexer', 'event-stream', 'postgres'],
    reqs: [
      ['Serve 6,000 req/s at peak', T(6000), 20],
      ['Queries hit the search index, not the database', noEdge('app-server', 'postgres'), 20],
      ['Updates flow DB → stream → indexer → index', path('postgres', 'event-stream', 'search-indexer', 'elasticsearch'), 20],
      ['p95 under 200 ms', p95(200), 20],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 14], ['cache', 'redis', 3, 1, -1], ['es', 'elasticsearch', 4, 3, -1], ['cat', 'serverless', 3, 4, 1], ['db', 'postgres', 4, 2, 1], ['cdc', 'event-stream', 5, 1, 1], ['idx', 'search-indexer', 6, 11, 1]],
    e: 'c>lb lb>app app>cache cache>es app>cat cat>db db>cdc cdc>idx idx>es',
    x: `Search servers (14 replicas) take 6,000 req/s. Half goes to a Redis query cache in front of a 3-node search cluster; at 80% reads only ~28% of that reaches the index (~840 req/s). The other half are writes, handled by a separate serverless catalogue service that owns Postgres (2 instances).

Latency: the write path is the slowest (LB, app, catalogue, Postgres, stream, indexer, index ≈ 124 ms), so p95 ≈ 186 ms. Note the search tier never talks to Postgres directly.

Change data capture publishes every product change from Postgres into an event stream; search indexers turn rows into documents (tokenised title, description, facets) and upsert them into the index. Refresh interval of ~1 s gives searchability within seconds, comfortably within the one-minute target.

Interviewers probe shard sizing (50M docs × ~2 KB ≈ 100 GB, a few primary shards plus replicas), relevance tuning (BM25 plus business boosts like stock and margin), consistency (search may show a price a few seconds stale, so the checkout must re-read Postgres), and reindexing (build a new index in the background and swap an alias).`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 12], ['db', 'postgres', 3, 3]],
    be: 'c>lb lb>app app>db',
  }),

  'Collaborative Editor': P({
    s: 'Build a Google Docs-style editor: 1M concurrent editors in 300k documents, generating 8,000 edit operations/s at peak with up to 50 people in one doc. Every participant must see others\' edits within 200 ms and documents must converge to the same state. Edits must survive a server crash, and version history is required.',
    h: 'Route each document to a collaboration engine over WebSockets, merge with OT/CRDT, append ops to a durable log, and snapshot periodically.',
    ref: 'Real-time collaboration uses Operational Transformation or CRDTs so concurrent edits converge. All editors of a document are routed to the same collaboration engine instance (by document id) to serialise operations cheaply. Operations are appended to a durable log for crash recovery and history, with periodic snapshots to bound replay time.',
    rps: 8000, read: 0.3, req: ['websocket-gateway', 'collab-engine', 'event-stream', 'object-storage'],
    reqs: [
      ['Handle 8,000 ops/s at peak', T(8000), 20],
      ['Edits flow WebSocket → collab engine → durable log', path('websocket-gateway', 'collab-engine', 'event-stream'), 25],
      ['Snapshots are stored in object storage', has('object-storage'), 15],
      ['Collab engines run on at least 2 instances', red('collab-engine'), 10],
      ['p95 under 200 ms', p95(200), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 1, 0, { algorithm: 'Consistent Hash' }], ['ws', 'websocket-gateway', 2, 5], ['eng', 'collab-engine', 3, 5], ['reg', 'session-registry', 4, 1, -1], ['log', 'event-stream', 4, 1, 1, { rf: '3', ordering: 'FIFO per key' }], ['snap', 'worker', 5, 1, 1], ['blob', 'object-storage', 6, 1, 1, { versioning: 'Enabled' }]],
    e: 'c>lb lb>ws ws>eng eng>reg eng>log snap>blob',
    x: `A consistent-hash load balancer sends every editor of a document to the same WebSocket gateway shard, and the gateway forwards ops to the collaboration engine that owns the document. 5 gateways and 5 engines (10,000 capacity each) carry 8,000 ops/s at 80%.

The engine transforms (OT) or merges (CRDT) each incoming op against concurrent ones, assigns a revision number, broadcasts to other participants and appends the op to a replicated event stream (RF=3) before acknowledging — that is the durability point. A session registry records which engine owns which doc so a failed engine's docs can be reassigned and replayed from the log.

Snapshot workers fold the op log into periodic document snapshots in versioned object storage; recovery = latest snapshot + replay of later ops, and version history is just named snapshots. Interviewers probe OT vs CRDT (OT needs a central server, CRDTs allow offline/peer merge but carry metadata overhead), hot documents (one engine per doc caps a doc at one machine — fine for 50 editors), and cursor/presence traffic, which should be ephemeral and never logged.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 16], ['db', 'postgres', 3, 3]],
    be: 'c>lb lb>app app>db',
  }),

  'Webhook Platform': P({
    s: 'Your platform must deliver 5,000 webhook events/s to customer endpoints. Some customer servers are slow (2 s) or down for hours, and one bad endpoint must not delay deliveries for everyone else. Each event must be delivered at least once with retries for up to 3 days, and failures must be visible to customers.',
    h: 'Accept events into a durable queue, deliver from a worker pool through an egress proxy, retry with backoff, and park permanently failing events in a DLQ.',
    ref: 'Webhook delivery is an at-least-once outbound messaging problem. Events are persisted before acknowledging the producer, delivered by workers with timeouts, retried with exponential backoff and jitter, and moved to a dead-letter queue after the retry window. Per-endpoint isolation (separate queues or concurrency limits) prevents head-of-line blocking; signatures and idempotency ids let receivers deduplicate.',
    rps: 5000, read: 0.1, req: ['queue', 'worker', 'egress-proxy', 'dlq'],
    reqs: [
      ['Accept 5,000 events/s', T(5000), 20],
      ['Deliveries go through a queue, workers and an egress proxy', path('queue', 'worker', 'egress-proxy'), 20],
      ['Queue retries with backoff', cfg('queue', 'retry', 'Enabled'), 15],
      ['Failed events go to a dead-letter queue', cfg('queue', 'dlq', 'Enabled'), 15],
      ['Delivery attempts are logged for customers', has('log-store'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['gw', 'api-gateway', 1], ['api', 'app-server', 2, 12], ['q', 'queue', 3, 1, 0, { retry: 'Enabled', dlq: 'Enabled', visibility: '5m' }], ['w', 'worker', 4, 28, 0, { pool: 'Enabled' }], ['proxy', 'egress-proxy', 5, 2], ['dlq', 'dlq', 4, 1, 1], ['logs', 'log-store', 6, 1, 1], ['cb', 'circuit-breaker', 5, 1, 1]],
    e: 'c>gw gw>api api>q q>w w>proxy proxy>logs',
    x: `Producers POST events to the API (12 servers), which persist them into a queue and return immediately — the producer never waits on a customer endpoint. The queue feeds 28 delivery workers (5,600 capacity at 5,000 events/s); the DLQ only receives events that exhaust their retries.

Workers deliver with a short timeout through an egress proxy (stable outbound IPs customers can allowlist, request signing) and record every attempt in a log store so customers can see status and replay. Retries use exponential backoff with jitter over 3 days; after that the event moves to the DLQ. A circuit breaker per endpoint stops hammering an endpoint that is down and frees workers.

Interviewers probe isolation (per-tenant concurrency limits or sharded queues so one slow endpoint cannot exhaust workers), ordering (generally not guaranteed; include sequence numbers), and deduplication (event ids + signatures so receivers handle at-least-once safely).`,
    br: [['c', 'web-client', 0], ['gw', 'api-gateway', 1], ['api', 'app-server', 2, 12], ['w', 'worker', 3, 14]],
    be: 'c>gw gw>api api>w',
  }),

  'Distributed Scheduler': P({
    s: 'Build a distributed job scheduler that triggers 2,000 jobs/s at peak (cron jobs and one-off delayed tasks) for internal teams via an API taking 1,000 req/s. A job must fire once even if a scheduler node dies, and long jobs (minutes) must not block short ones. Job state and history must be durable.',
    h: 'Store job definitions durably, have redundant schedulers claim due jobs with leases, and hand work to a queue consumed by isolated worker pools.',
    ref: 'Durable schedulers store next-run times in a database, and scheduler replicas claim due jobs with leases or row locks (SELECT ... FOR UPDATE SKIP LOCKED) so each fires once. Execution is decoupled through a queue; workers ack on completion and retries plus DLQ handle failures. Priority lanes keep short jobs from waiting behind long ones.',
    rps: 1000, read: 0.5, req: ['job-scheduler', 'postgres', 'queue', 'worker'],
    reqs: [
      ['Serve 1,000 API req/s', T(1000), 20],
      ['Jobs are stored durably and dispatched through a queue', path('app-server', 'postgres'), 15],
      ['Schedulers are redundant', red('job-scheduler'), 15],
      ['Queue has priority lanes for short vs long jobs', cfg('queue', 'priority', 'High / Low'), 15],
      ['Failed jobs go to a dead-letter queue', cfg('queue', 'dlq', 'Enabled'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['api', 'app-server', 2, 3], ['db', 'postgres', 3, 1, 0, { role: 'Primary + sync standby' }], ['sch', 'job-scheduler', 3, 2, 1], ['q', 'queue', 4, 1, 1, { priority: 'High / Low', dlq: 'Enabled', retry: 'Enabled' }], ['w', 'worker', 5, 10, 1, { pool: 'Enabled' }], ['dlq', 'dlq', 5, 1, 2]],
    e: 'c>lb lb>api api>db sch>db sch>q q>w q>dlq',
    x: `Clients register jobs through 3 API servers into Postgres (primary + sync standby), which stores definitions and next_run_at. Two scheduler instances poll for due rows using SELECT ... FOR UPDATE SKIP LOCKED and a lease, so each due job is claimed by exactly one scheduler; if one dies, its lease expires and the other picks up.

Claimed jobs are enqueued with a priority lane (short/high vs long/low) so a batch of 10-minute jobs never blocks a 100 ms reminder. 10 workers pull from the queue (2,000 jobs/s capacity in reality); failures retry with backoff and eventually go to the DLQ for inspection. Note the scheduler path has no client entry in the simulator, which is fine — it is an internal loop.

"Exactly once" is really at-least-once dispatch plus idempotent job handlers (job_id + scheduled_time as the idempotency key). Interviewers probe clock skew (use the DB clock), thundering herds at :00 (add jitter or spread cron), and sharding job tables by hash once one primary is not enough.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['api', 'app-server', 2, 3], ['db', 'postgres', 3], ['sch', 'job-scheduler', 3, 1, 1], ['w', 'worker', 4, 10, 1]],
    be: 'c>lb lb>api api>db sch>db sch>w',
  }),

  'Metrics Platform': P({
    s: 'Build a metrics platform that ingests 60,000 data points/s from 20,000 hosts and serves dashboards and alerts. Ingestion bursts during incidents to 2x normal, exactly when dashboards are used most. Dashboards must load in under 300 ms p95, and 13 months of history is required at lower resolution.',
    h: 'Collectors batch into a durable stream; stream processors downsample into a TSDB; dashboards query the TSDB through a cache; old data goes to object storage.',
    ref: 'Metrics systems separate ingestion from query. Agents send to collectors that batch and forward into a durable log, which buffers incident bursts. Writers append to a time-series database optimised for compression (delta-of-delta, XOR); rollup jobs downsample old data. Cardinality (unique label combinations) is the main cost driver and must be limited.',
    rps: 60000, read: 0.2, req: ['telemetry-collector', 'event-stream', 'stream-processor', 'metrics-store'],
    reqs: [
      ['Ingest 60,000 points/s', T(60000), 25],
      ['Ingestion buffers through a durable stream into the TSDB', path('telemetry-collector', 'event-stream', 'stream-processor', 'metrics-store'), 25],
      ['Stream is replicated', cfg('event-stream', 'rf', '3'), 15],
      ['Long-term history is archived to object storage', has('object-storage'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['col', 'telemetry-collector', 1, 3], ['log', 'event-stream', 2, 1, 0, { rf: '3', partitions: '48' }], ['sp', 'stream-processor', 3, 13], ['tsdb', 'metrics-store', 4, 2], ['roll', 'batch-job', 5, 1, 1], ['blob', 'object-storage', 6, 1, 1, { class: 'Infrequent access', lifecycle: 'Enabled' }], ['q', 'app-server', 5, 1, -1], ['alert', 'notification-service', 6, 1, -1]],
    e: 'c>col col>log log>sp sp>tsdb roll>blob q>tsdb q>alert',
    x: `Hosts send to 3 collectors (90,000 capacity, so a 1.5x burst still fits) which batch points into a 48-partition event stream with RF=3. The stream is the shock absorber: during an incident, ingestion keeps accepting while processors catch up, and dashboards are not starved.

13 stream processors (65,000 capacity) validate, enforce cardinality limits and write to a 2-node TSDB (100,000 capacity). A rollup batch job downsamples to 1-minute and 1-hour resolution and archives to object storage with lifecycle rules for 13-month retention. The query/alert service reads the TSDB (internal path, no client entry needed in the sim).

Interviewers probe cardinality explosions (a user_id label can create millions of series — reject at the processor), push vs pull (Prometheus-style scraping vs agents pushing), and query fan-out across shards for long ranges (serve from rollups).`,
    br: [['c', 'web-client', 0], ['col', 'telemetry-collector', 1, 3], ['tsdb', 'metrics-store', 2]],
    be: 'c>col col>tsdb',
  }),

  'Logging Platform': P({
    s: 'Centralise logs from 5,000 services producing 40,000 log events/s (1 KB each), with spikes when things break. Engineers search the last 14 days interactively, compliance needs 1 year, and dropped logs during an outage are unacceptable. Storage cost for a year of hot search would be prohibitive.',
    h: 'Collectors → durable stream → processors → searchable log store for 14 days, with everything also archived cheaply in object storage.',
    ref: 'Log pipelines buffer through a durable log so downstream slowness does not drop data. Processors parse, redact and enrich events, then fan out to a hot searchable store with short retention and a cheap archive tier. Tiered retention keeps interactive search fast while meeting compliance at low cost.',
    rps: 40000, read: 0.1, req: ['telemetry-collector', 'event-stream', 'log-store', 'object-storage'],
    reqs: [
      ['Ingest 40,000 events/s', T(40000), 25],
      ['Logs buffer through a stream into the log store', path('event-stream', 'stream-processor', 'log-store'), 20],
      ['Raw logs are archived to object storage', path('stream-processor', 'object-storage'), 15],
      ['Archive uses an archive storage class', cfg('object-storage', 'class', 'Archive'), 10],
      ['Stream retains 7 days for replay', cfg('event-stream', 'retention', '7 days'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['col', 'telemetry-collector', 1, 2], ['log', 'event-stream', 2, 1, 0, { rf: '3', partitions: '48', retention: '7 days' }], ['sp', 'stream-processor', 3, 9], ['ls', 'log-store', 4, 1, -1], ['blob', 'object-storage', 4, 1, 1, { class: 'Archive', lifecycle: 'Enabled' }]],
    e: 'c>col col>log log>sp sp>ls sp>blob',
    x: `Agents ship to 2 collectors (60,000 capacity) which write into a replicated event stream with 7 days retention — if the log store falls behind or is down, nothing is dropped and processors can replay.

9 stream processors (45,000 capacity) parse, redact secrets/PII and enrich, then write each event to both the hot log store (14-day retention, ~20,000 events/s per branch here) and object storage in the Archive class with lifecycle rules for the 1-year compliance copy.

Interviewers probe cost (40k × 1 KB ≈ 3.5 TB/day; hot-indexing a year would be ~1.2 PB), sampling of debug logs, per-team quotas to stop a noisy service, and rehydrating archived logs into a temporary index for investigations.`,
    br: [['c', 'web-client', 0], ['col', 'telemetry-collector', 1, 2], ['ls', 'log-store', 2, 2]],
    be: 'c>col col>ls',
  }),

  'Feature Flag Platform': P({
    s: 'Build a feature flag service used by 2,000 services that evaluate flags 30,000 times/s in total. Flag evaluation must add under 30 ms p95 and must keep working if the flag service is down. Flag changes should reach all services within 10 seconds, and every change must be audited.',
    h: 'Services read flags through a cache-backed config service; changes are fanned out via pub/sub and recorded in an audit log.',
    ref: 'Feature flags are configuration that is read constantly and changed rarely. Clients cache the full ruleset locally and evaluate in-process; a config service distributes versioned rulesets and pushes change notifications (streaming or pub/sub). If the service is unreachable, clients use the last known good config. Changes are audited and can be rolled out by percentage.',
    rps: 30000, read: 0.98, req: ['config-service', 'redis', 'pubsub', 'audit-log'],
    reqs: [
      ['Serve 30,000 evaluations/s', T(30000), 25],
      ['Flags are read through a cache', path('config-service', 'redis', 'postgres'), 20],
      ['Changes are pushed via pub/sub', has('pubsub'), 15],
      ['Every change is audited', has('audit-log'), 10],
      ['p95 under 30 ms', p95(30), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 2], ['cfg', 'config-service', 2, 4], ['cache', 'redis', 3], ['db', 'postgres', 4, 2], ['adm', 'app-server', 3, 1, 1], ['ps', 'pubsub', 4, 1, 1], ['audit', 'audit-log', 5, 1, 1]],
    e: 'c>lb lb>cfg cfg>cache cache>db adm>ps adm>audit ps>cfg',
    x: `SDKs fetch the ruleset from 4 config-service replicas (40,000 capacity at 30,000 req/s) behind a load balancer; the config service serves from Redis, which absorbs ~90% of reads so Postgres sees only a few thousand req/s. Latency path: LB 1 + config 3 + Redis 1 + Postgres 8 = 13 ms → p95 ≈ 20 ms.

In reality SDKs evaluate flags in-process from a locally cached ruleset, so the service being down only freezes flags at their last known values — the fallback that makes this safe. Admin changes go through an admin app that writes the audit log and publishes a change event on pub/sub; config servers and SDK streams pick it up in seconds.

Interviewers probe percentage rollouts (hash(user_id, flag) mod 100 for sticky buckets), kill switches, stale-flag cleanup, and why evaluating remotely per request is a bad idea (latency and a hard dependency).`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['cfg', 'config-service', 2, 4], ['db', 'postgres', 3]],
    be: 'c>lb lb>cfg cfg>db',
  }),

  'Distributed Cache': P({
    s: 'Design a distributed cache layer in front of a product database for 50,000 req/s with 95% reads. A single cache node holds only a fraction of the 500 GB hot set, a node failure must not stampede the database, and popular keys expire at the same moment every hour. Keep p95 under 60 ms.',
    h: 'Shard keys across cache nodes with consistent hashing, add TTL jitter and single-flight refresh, and keep a database read replica as the backstop.',
    ref: 'Distributed caches partition keys with consistent hashing so adding or losing a node only remaps ~1/N of keys. Synchronised expiry causes stampedes; TTL jitter spreads expirations and single-flight (request coalescing) lets one caller refill a key while others wait. Replication of cache shards and a read replica behind the cache limit the blast radius of failures.',
    rps: 50000, read: 0.95, req: ['redis', 'postgres', 'load-balancer'],
    reqs: [
      ['Serve 50,000 req/s', T(50000), 20],
      ['Cache sharded across at least 2 nodes', red('redis'), 15],
      ['TTL jitter enabled', cfg('redis', 'jitter', 'Enabled'), 15],
      ['Single-flight refresh enabled', cfg('redis', 'singleFlight', 'Enabled'), 15],
      ['p95 under 60 ms', p95(60), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 3, 0, { algorithm: 'Consistent Hash' }], ['app', 'app-server', 2, 110], ['cache', 'redis', 3, 3, 0, { jitter: 'Enabled', singleFlight: 'Enabled', eviction: 'LFU' }], ['rr', 'read-replica', 4, 3], ['db', 'postgres', 5, 1, 1, { role: 'Primary + sync standby' }]],
    e: 'c>lb lb>app app>cache cache>rr',
    x: `Clients hit a consistent-hash load balancer tier (3 × 20,000) and a large app fleet that looks keys up in a 3-node Redis cluster. Consistent hashing means losing one of three nodes remaps a third of keys, not all of them.

With 95% reads at a 90% hit rate, only (0.1×0.95+0.05) = 14.5% → ~7,250 req/s miss through, served by 3 read replicas (9,000 capacity); the Postgres primary with a sync standby takes only writes and replication. TTL jitter spreads the hourly expiry over minutes, and single-flight collapses thousands of concurrent misses on one hot key into one database read. LFU eviction keeps the hot set resident.

Latency: 1 + 20 + 1 + 8 = 30 ms → p95 45 ms. Interviewers probe hot keys (replicate them or add a local in-process cache), write consistency (delete-on-write vs write-through), and why the database must never be sized for 0% hit rate yet must survive one node's worth of misses.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 3], ['app', 'app-server', 2, 110], ['cache', 'redis', 3], ['db', 'postgres', 4]],
    be: 'c>lb lb>app app>cache cache>db',
  }),

  'Object Storage Service': P({
    s: 'Build an S3-like object store: 20,000 req/s of PUT/GET at 80% reads, objects from 1 KB to 5 GB, 11 nines durability. Large uploads must be resumable, metadata lookups must be fast, and losing a disk or an availability zone must not lose data.',
    h: 'Separate a metadata service (fast KV, cached) from chunked data nodes spread across availability zones, with backups/versioning.',
    ref: 'Object stores split metadata (bucket, key → version, chunk locations) from data (immutable chunks on storage nodes). Large objects use multipart uploads. Durability comes from replication or erasure coding across failure domains (disks, racks, AZs), plus background scrubbing and repair. Metadata needs a strongly consistent, partitioned key-value store.',
    rps: 20000, read: 0.8, req: ['dynamodb', 'chunking-service', 'multi-az'],
    reqs: [
      ['Serve 20,000 req/s', T(20000), 20],
      ['Metadata lookups go through a cache to a KV store', path('app-server', 'redis', 'dynamodb'), 20],
      ['Data is chunked onto storage nodes', path('chunking-service', 'object-storage'), 20],
      ['Data spans multiple availability zones', has('multi-az'), 10],
      ['Metadata reads are strongly consistent', cfg('dynamodb', 'reads', 'Strongly consistent'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 2, 0, { healthChecks: 'Enabled' }], ['fe', 'app-server', 2, 44], ['cache', 'redis', 3, 1, -1], ['meta', 'dynamodb', 4, 1, -1, { reads: 'Strongly consistent' }], ['chunk', 'chunking-service', 3, 27, 1], ['data', 'object-storage', 4, 1, 1], ['az', 'multi-az', 5], ['bk', 'backup', 5, 1, 1]],
    e: 'c>lb lb>fe fe>cache cache>meta fe>chunk chunk>data',
    x: `44 front-end servers (22,000 capacity) behind 2 load balancers split each request into a metadata lookup and a data operation. Metadata (bucket/key → version id, chunk list, ACL) lives in a strongly consistent KV store with Redis in front; with 80% reads only 28% reaches the KV.

The data path goes through 27 chunking services (10,800 capacity at 10,000 req/s) that split objects into chunks for multipart, resumable upload, and place them on storage nodes. Multi-AZ placement plus erasure coding (e.g. 10+4) survives an entire zone loss at ~1.4x storage overhead instead of 3x replication; backups and background scrubbing catch silent corruption.

Interviewers probe read-after-write consistency for new keys, listing performance (prefix-partitioned metadata), garbage collection of orphaned chunks after failed uploads, and how durability nines are actually computed from disk failure rates and repair time.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1], ['fe', 'app-server', 2, 24], ['data', 'object-storage', 3], ['meta', 'postgres', 3, 1, 1]],
    be: 'c>lb lb>fe fe>data fe>meta',
  }),

  'Kafka-Like Streaming Platform': P({
    s: 'Build a Kafka-like streaming platform for 80,000 messages/s from producers, with consumers replaying up to 7 days. Per-key ordering is required, a broker failure must not lose acknowledged messages, and consumer groups scale independently. Some consumers need exactly-once processing.',
    h: 'Partitioned, replicated log (RF 3, enough partitions for parallelism), idempotent/transactional producers, and consumers that commit offsets.',
    ref: 'A distributed log stores each partition as an append-only sequence replicated to followers; producers write to the leader and are acknowledged once in-sync replicas have the record (acks=all). Ordering is per partition, so keys hash to partitions. Consumers track offsets; consumer groups split partitions among members. Idempotent producers and transactions enable exactly-once read-process-write.',
    rps: 80000, read: 0.3, req: ['event-stream', 'stream-processor'],
    reqs: [
      ['Handle 80,000 msg/s', T(80000), 20],
      ['Log replicated with RF 3', cfg('event-stream', 'rf', '3'), 20],
      ['Enough partitions for parallel consumers', cfg('event-stream', 'partitions', '96'), 15],
      ['Exactly-once delivery available', cfg('event-stream', 'delivery', 'Exactly-once (idempotent producer + txn)'), 15],
      ['Consumers process from the log', path('event-stream', 'stream-processor'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 4], ['log', 'event-stream', 2, 1, 0, { rf: '3', partitions: '96', retention: '7 days', delivery: 'Exactly-once (idempotent producer + txn)' }], ['sp', 'stream-processor', 3, 17], ['meta', 'config-service', 2, 1, 1], ['tier', 'object-storage', 3, 1, 1]],
    e: 'c>lb lb>log log>sp',
    x: `Producers send to the broker cluster (modelled as one event-stream component at 100,000 msg/s) through a bootstrap/LB tier. 96 partitions give enough parallelism that 17 consumer instances (85,000 capacity) can drain 80,000 msg/s; keys hash to partitions so per-key order holds.

RF=3 with acks=all and min.insync.replicas=2 means an acknowledged message survives any single broker loss. A controller/metadata service (KRaft-style) tracks partition leadership. Old segments can be tiered to object storage to make 7-day (or longer) retention cheap.

Exactly-once uses idempotent producers (sequence numbers per partition) plus transactions that atomically write outputs and commit consumer offsets. Interviewers probe rebalancing pauses, hot partitions from skewed keys, why more partitions are not free (leader elections, file handles), and consumer lag as the key SLO.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 4], ['log', 'event-stream', 2], ['sp', 'stream-processor', 3, 17]],
    be: 'c>lb lb>log log>sp',
  }),

  'Sampling Bias in Event Collection': P({
    s: 'Your recommendation model trains on click events, but the mobile SDK drops events when the app is backgrounded and the web tracker is blocked for ~30% of users. The model therefore over-learns from desktop power users. Events arrive at 3,000/s. Redesign collection so the training set is representative and its coverage can be monitored.',
    h: 'Collect server-side as well as client-side into one durable stream, validate coverage before data lands in the dataset store.',
    ref: 'Sampling bias appears when the probability of an event being logged depends on user attributes. Server-side logging of impressions and outcomes avoids client drop-off, and a durable stream prevents loss. Validators should check coverage by segment (platform, region) against known traffic, and reweighting can correct residual bias.',
    rps: 3000, read: 0.1, req: ['event-stream', 'data-validator', 'dataset-store'],
    reqs: [
      ['Collect 3,000 events/s without loss', T(3000), 20],
      ['Events are logged server-side through the app tier', path('app-server', 'event-stream'), 20],
      ['Coverage is validated before landing', path('event-stream', 'data-validator', 'dataset-store'), 25],
      ['Coverage metrics are monitored', has('metrics-store'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 7], ['log', 'event-stream', 3, 1, 0, { rf: '3' }], ['val', 'data-validator', 4, 2], ['ds', 'dataset-store', 5, 16, -1], ['m', 'metrics-store', 5, 1, 1]],
    e: 'c>lb lb>app app>log log>val val>ds val>m',
    x: `Impressions and outcomes are now logged on the server as each request is served, so backgrounded apps and ad blockers no longer silently drop data. 7 app servers handle 3,000 req/s and publish to a replicated event stream.

Two validators (4,000 capacity) check schema and, crucially, coverage: the share of events per platform/region compared with request logs. Validated rows land in the dataset store; coverage metrics go to a metrics store with alerts when a segment drops. Note: dataset-store throughput is a teaching approximation — real systems batch writes.

Interviewers probe residual bias (users who never see an item can never click it — exposure bias; fix with exploration traffic or inverse propensity weighting) and consent (server-side logging must still honour opt-outs).`,
    br: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 7], ['ds', 'dataset-store', 3]],
    be: 'c>lb lb>app app>ds',
  }),

  'Joining Late-Arriving Labels': P({
    s: 'A fraud model is trained on transactions (2,000/s), but chargeback labels arrive up to 60 days later. The current pipeline joins labels nightly against whatever features exist now, leaking future information and mislabelling recent transactions as legitimate. Build a pipeline that joins labels to the features as they were at transaction time.',
    h: 'Log features at prediction time into a stream and feature store with point-in-time joins; join labels when they arrive and only train on matured examples.',
    ref: 'Delayed labels need two things: features snapshotted at prediction time (so joins are point-in-time correct) and a maturity window so unlabelled recent examples are not treated as negatives. A feature store with point-in-time joins or logged features solves leakage; label joins are re-run as labels arrive.',
    rps: 2000, read: 0.3, req: ['event-stream', 'feature-store', 'batch-job', 'dataset-store'],
    reqs: [
      ['Handle 2,000 transactions/s', T(2000), 20],
      ['Features are logged at prediction time', path('model-server', 'event-stream', 'feature-store'), 20],
      ['Point-in-time joins enabled', cfg('feature-store', 'pointInTime', 'Enabled'), 25],
      ['A label-join batch job builds the training set', has('batch-job'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 5], ['ms', 'model-server', 2, 6], ['log', 'event-stream', 3], ['sp', 'stream-processor', 4], ['fs', 'feature-store', 5, 1, 0, { pointInTime: 'Enabled' }], ['join', 'batch-job', 5, 1, 1], ['ds', 'dataset-store', 6, 1, 1]],
    e: 'c>app app>ms ms>log log>sp sp>fs join>ds',
    x: `Each transaction is scored by 6 model servers (2,400 capacity at 2,000 req/s) and the exact feature vector used is logged to an event stream and written to a feature store with timestamps.

When chargebacks arrive, a batch job joins each label to the feature row as of the transaction timestamp (point-in-time join), so no feature computed after the event can leak in. Only transactions older than the maturity window (e.g. 60 days) are written as negatives into the dataset store; recent unlabelled ones are excluded or weighted.

Interviewers probe the trade-off between label maturity and freshness (train on 60-day-old data vs using early proxy labels), survival-style modelling, and backfilling when a new feature is added (it has no logged history, so you need point-in-time recomputation).`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 5], ['ms', 'model-server', 2, 5], ['join', 'batch-job', 3], ['ds', 'dataset-store', 4]],
    be: 'c>app app>ms join>ds',
  }),

  'Human Labeling Throughput': P({
    s: 'A content-moderation model needs 200,000 new human labels per week, but the in-house tool shows items one at a time from a database query and labelers sit idle. Items arrive at 20 req/s from production. Labels must be quality-checked before they reach training data, and the team wants the most informative items labeled first.',
    h: 'Route items through a labeling queue into multiple labeling tool instances, validate labels, and write them to the dataset store.',
    ref: 'Labeling throughput is a queueing problem: a dedicated labeling queue keeps every labeler fed and can prioritise items (active learning by model uncertainty). Quality control uses gold questions, overlap between labelers and agreement metrics before labels enter the training set.',
    rps: 20, read: 0.1, req: ['labeling-queue', 'labeling-tool', 'data-validator', 'dataset-store'],
    reqs: [
      ['Absorb 20 items/s', T(20), 20],
      ['Items flow through a labeling queue to the tool', path('labeling-queue', 'labeling-tool'), 25],
      ['Labels are quality-checked before landing', path('labeling-tool', 'data-validator', 'dataset-store'), 25],
      ['At least 2 labeling tool instances', red('labeling-tool'), 10],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1], ['rank', 'model-server', 2], ['lq', 'labeling-queue', 3], ['lt', 'labeling-tool', 4, 5], ['val', 'data-validator', 5], ['ds', 'dataset-store', 6]],
    e: 'c>app app>rank rank>lq lq>lt lt>val val>ds',
    x: `Production items go through a model server that scores uncertainty, so the labeling queue holds the most informative items first (active learning). 5 labeling-tool instances (25 items/s capacity at 20 items/s) represent labeler capacity; the queue pushes work so nobody waits on a slow database query.

Each label passes through a data validator: gold-question accuracy, inter-annotator agreement on overlapping items, and schema checks. Only validated labels land in the versioned dataset store.

200k labels/week ≈ 0.33 labels/s of human output — the bottleneck is people, so interviewers probe prioritisation, consensus vs single labels, and model-assisted pre-labeling to raise each labeler's throughput.`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1], ['lt', 'labeling-tool', 2], ['ds', 'dataset-store', 3]],
    be: 'c>app app>lt lt>ds',
  }),

  'Filtering Sensitive Data Before Training': P({
    s: 'Support chat transcripts (500 msgs/s) are being used to fine-tune a model, but some contain card numbers, emails and health details. Legal requires that no raw PII ever reaches the training dataset or the shared warehouse, and that every redaction be auditable. Build the ingestion path.',
    h: 'Put a redaction/validation step between the raw stream and every training sink; log decisions to an audit log.',
    ref: 'PII filtering must happen before data lands anywhere broadly accessible. A stream processor detects and redacts identifiers (regex + NER), a validator rejects rows that still look sensitive, and an audit log records what was removed. Raw data stays in a restricted, short-retention store.',
    rps: 500, read: 0.1, req: ['event-stream', 'stream-processor', 'data-validator', 'dataset-store', 'audit-log'],
    reqs: [
      ['Process 500 msgs/s', T(500), 20],
      ['Data is redacted and validated before the dataset store', path('stream-processor', 'data-validator', 'dataset-store'), 30],
      ['Raw stream never writes directly to the dataset', noEdge('event-stream', 'dataset-store'), 15],
      ['Redactions are audited', has('audit-log'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 2], ['log', 'event-stream', 2, 1, 0, { retention: '1 day' }], ['red', 'stream-processor', 3], ['val', 'data-validator', 4], ['ds', 'dataset-store', 5, 3, -1], ['audit', 'audit-log', 5, 1, 1]],
    e: 'c>app app>log log>red red>val val>ds val>audit',
    x: `Transcripts enter a short-retention (1 day), access-restricted event stream. A redaction stream processor masks card numbers (Luhn-checked regex), emails, phone numbers and health terms using NER; a validator re-scans output and rejects anything still matching, sending a record of every redaction/rejection to the audit log.

Only clean rows reach the dataset store (3 instances for 300 req/s of writes in this model). There is no direct path from the raw stream to training data — the noEdge rule enforces that.

Interviewers probe recall vs precision of PII detection (prefer over-redaction), re-identification via quasi-identifiers, deletion requests (keep lineage so a user's data can be removed and models retrained), and why redaction must be upstream of the warehouse, not a training-time filter.`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 2], ['log', 'event-stream', 2], ['ds', 'dataset-store', 3, 3]],
    be: 'c>app app>log log>ds',
  }),

  'Outgrowing the Nightly Window': P({
    s: 'A nightly preprocessing job reads the warehouse and builds training data, but data volume has grown 5x and the job now takes 9 hours of a 6-hour window, delaying model retrains. Upstream events arrive at 1,200/s. Make preprocessing fit, ideally by processing incrementally instead of all at night.',
    h: 'Move transformation into a continuous stream processor and land results in the dataset store incrementally; keep only a light batch job for final assembly.',
    ref: 'Batch windows break as data grows. Options: parallelise the batch (more workers, partitioned input), or move to incremental processing where each new partition or event is transformed as it arrives, leaving only a small compaction step at night. Incremental pipelines also improve freshness.',
    rps: 1200, read: 0.1, req: ['event-stream', 'stream-processor', 'dataset-store'],
    reqs: [
      ['Handle 1,200 events/s continuously', T(1200), 25],
      ['Events are transformed incrementally', path('event-stream', 'stream-processor', 'dataset-store'), 25],
      ['Warehouse is not on the hot path', noEdge('event-stream', 'data-warehouse'), 15],
      ['No component above 85% utilisation', util(85), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 3], ['log', 'event-stream', 2], ['sp', 'stream-processor', 3], ['ds', 'dataset-store', 4, 15], ['compact', 'batch-job', 5, 1, 1]],
    e: 'c>app app>log log>sp sp>ds compact>ds',
    x: `Instead of one giant nightly scan, events flow app → event stream → stream processor, which cleans, joins and featurises each record as it arrives, appending partitions to the dataset store. 15 dataset-store instances in this model absorb 1,200 writes/s (80%); in practice that is batched partition writes.

A small nightly compaction job only merges partitions and writes the training snapshot, finishing in minutes. 3 app servers run at 80%.

Interviewers probe exactly-once semantics for the incremental output, handling late data (watermarks), backfills when logic changes (replay the stream), and when simply parallelising the batch job is the cheaper answer.`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 3], ['dw', 'data-warehouse', 2], ['b', 'batch-job', 3], ['ds', 'dataset-store', 4]],
    be: 'c>app app>dw dw>b b>ds',
  }),

  'A Realtime Feature Arrives Too Late': P({
    s: 'A ride-pricing model uses "requests in this area in the last 5 minutes", but the feature is computed by an hourly batch job, so prices react an hour late. Ride requests arrive at 4,000/s and the model server must fetch features in under 10 ms. Make the feature fresh within seconds.',
    h: 'Compute the windowed count in a stream processor and write it to an online feature store set to Streaming freshness.',
    ref: 'Real-time features (counts over sliding windows) are computed by stream processors over an event log and written to an online feature store with low-latency point lookups. The same definitions should backfill the offline store to avoid training-serving skew.',
    rps: 4000, read: 0.5, req: ['event-stream', 'stream-processor', 'feature-store', 'model-server'],
    reqs: [
      ['Serve 4,000 req/s', T(4000), 20],
      ['Feature computed from a stream into the feature store', path('event-stream', 'stream-processor', 'feature-store'), 25],
      ['Feature store freshness is streaming', cfg('feature-store', 'freshness', 'Streaming'), 20],
      ['Model server reads the online store', path('model-server', 'feature-store'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 9], ['ms', 'model-server', 3, 6, -1], ['log', 'event-stream', 3, 1, 1], ['sp', 'stream-processor', 4, 1, 1], ['fs', 'feature-store', 5, 1, 0, { freshness: 'Streaming' }]],
    e: 'c>lb lb>app app>ms app>log ms>fs log>sp sp>fs',
    x: `9 app servers handle 4,000 req/s; each request goes to the model server (6 replicas, 2,400 capacity for 2,000 req/s) and also emits a ride-request event to the stream.

A stream processor maintains 5-minute sliding window counts per geohash and upserts them to the online feature store (streaming freshness). The model server reads that key in ~3 ms, so prices respond within seconds of demand spikes.

Interviewers probe window semantics (tumbling vs sliding, event time vs processing time), what happens if the stream lags (fall back to the last value plus a staleness flag), and using the same transformation to backfill training data so offline and online agree.`,
    br: [['c', 'mobile-client', 0], ['lb', 'load-balancer', 1], ['app', 'app-server', 2, 9], ['ms', 'model-server', 3, 6], ['fs', 'feature-store', 4], ['b', 'batch-job', 3, 1, 1]],
    be: 'c>lb lb>app app>ms ms>fs b>fs',
  }),

  'Duplicate Events Corrupt Training Examples': P({
    s: 'Mobile clients retry on flaky networks, so 3-5% of purchase events appear two or three times. The conversion model is learning inflated purchase rates. Events arrive at 5,000/s through an at-least-once pipeline. Remove duplicates before they reach the dataset, without dropping real repeat purchases.',
    h: 'Have clients attach an event id; deduplicate in a stream processor using a short-TTL key store, and use exactly-once delivery in the stream.',
    ref: 'At-least-once delivery means duplicates are inevitable; correctness comes from idempotency. Clients generate a unique event id per logical event; a deduplicator remembers seen ids for a window (in Redis or processor state) and drops repeats. Exactly-once stream semantics prevent the pipeline itself from adding duplicates.',
    rps: 5000, read: 0.1, req: ['event-stream', 'stream-processor', 'redis', 'dataset-store'],
    reqs: [
      ['Handle 5,000 events/s', T(5000), 20],
      ['Events are deduplicated against a seen-id store', path('stream-processor', 'redis'), 25],
      ['Stream uses exactly-once delivery', cfg('event-stream', 'delivery', 'Exactly-once (idempotent producer + txn)'), 20],
      ['Deduplicated events land in the dataset store', path('stream-processor', 'data-validator', 'dataset-store'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'mobile-client', 0], ['app', 'app-server', 1, 11], ['log', 'event-stream', 2, 1, 0, { delivery: 'Exactly-once (idempotent producer + txn)' }], ['sp', 'stream-processor', 3], ['seen', 'redis', 4, 1, -1, { ttl: '1h' }], ['val', 'data-validator', 4, 2, 1], ['ds', 'dataset-store', 5, 26, 1]],
    e: 'c>app app>log log>sp sp>seen sp>val val>ds',
    x: `Clients stamp each purchase with a UUID generated once and reused on retry. 11 app servers forward events into an exactly-once event stream, so the pipeline itself never duplicates.

The stream processor checks SETNX event_id in Redis with a 1-hour TTL: the first sighting passes, retries are dropped. Real repeat purchases have different ids, so they survive. Clean events pass a validator and land in the dataset store (26 instances sized for ~2,500 writes/s in this teaching model; real systems batch).

Interviewers probe dedupe window size vs memory (ids × TTL), what if a retry arrives after the window (bound client retry time), and whether to dedupe by content hash when clients lack ids (risky — it merges real repeats).`,
    br: [['c', 'mobile-client', 0], ['app', 'app-server', 1, 11], ['log', 'event-stream', 2], ['sp', 'stream-processor', 3], ['ds', 'dataset-store', 4, 26]],
    be: 'c>app app>log log>sp sp>ds',
  }),

  'Backfills Overwhelm the Pipeline': P({
    s: 'When a feature definition changes, the team replays 90 days of events through the same pipeline that serves live traffic (2,000 events/s). Backfills starve live processing and online features go stale for hours. Design the pipeline so backfills run in isolation and never slow live features.',
    h: 'Live traffic keeps its own stream processor path; backfills run as a separate batch job from long-retention storage on a dedicated worker pool.',
    ref: 'Backfills should be isolated from live paths: separate compute (dedicated pools or batch jobs), reading from the archived log or warehouse rather than the live consumer group, and writing to a new feature version that is swapped in when complete. Rate limits and priority lanes protect shared sinks.',
    rps: 2000, read: 0.1, req: ['event-stream', 'stream-processor', 'batch-job', 'feature-store'],
    reqs: [
      ['Handle 2,000 live events/s', T(2000), 20],
      ['Live path: stream → processor → feature store', path('event-stream', 'stream-processor', 'feature-store'), 20],
      ['Backfills run on a dedicated worker pool', cfg('worker', 'pool', 'Enabled'), 20],
      ['No component above 80% utilisation', util(80), 20],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 5], ['log', 'event-stream', 2, 1, 0, { retention: '30 days' }], ['sp', 'stream-processor', 3], ['fs', 'feature-store', 4], ['arch', 'object-storage', 2, 1, 1], ['bf', 'batch-job', 3, 1, 1], ['w', 'worker', 4, 1, 1, { pool: 'Enabled' }]],
    e: 'c>app app>log log>sp sp>fs arch>bf bf>w w>fs',
    x: `Live events go app (5 servers at 80%) → stream → stream processor → online feature store, untouched by backfills.

Backfills read archived events from object storage in a batch job and compute on a dedicated worker pool, writing a new feature version into the feature store. When complete, the model is switched to the new version. Because the backfill has its own compute and does not join the live consumer group, live freshness is unaffected.

Interviewers probe protecting the shared sink (rate-limit backfill writes, or write offline first), versioning features so half-backfilled data is never served, and why replaying through the live consumer group is the anti-pattern.`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 5], ['log', 'event-stream', 2], ['sp', 'stream-processor', 3], ['fs', 'feature-store', 4], ['bf', 'batch-job', 2, 1, 1]],
    be: 'c>app app>log log>sp sp>fs bf>log',
  }),

  'Training-Serving Skew': P({
    s: 'A churn model scores 0.91 AUC offline but performs barely better than random in production. Investigation shows training features come from SQL in the warehouse while serving recomputes them in Python with different null handling and time zones. Serving traffic is 1,500 req/s. Eliminate the skew structurally.',
    h: 'Define features once in a feature store; train from point-in-time offline features and serve from the same store online.',
    ref: 'Training-serving skew occurs when features are computed differently (or at different times) offline and online. A feature store with a single definition materialised to both offline and online stores, plus point-in-time joins for training and logging of served features, removes the mismatch.',
    rps: 1500, read: 0.5, req: ['feature-store', 'model-server', 'training-job'],
    reqs: [
      ['Serve 1,500 req/s', T(1500), 20],
      ['Serving reads features from the feature store', path('model-server', 'feature-store'), 25],
      ['Training reads the same feature store with point-in-time joins', cfg('feature-store', 'pointInTime', 'Enabled'), 20],
      ['Models are promoted through a registry', has('model-registry'), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 4], ['ms', 'model-server', 2, 5], ['fs', 'feature-store', 3, 1, 0, { pointInTime: 'Enabled' }], ['sp', 'stream-processor', 2, 1, 1], ['train', 'training-job', 4, 1, 1], ['reg', 'model-registry', 5, 1, 1]],
    e: 'c>app app>ms ms>fs sp>fs train>reg',
    x: `There is now one definition per feature, materialised by a stream processor into the feature store. Online, 5 model servers (2,000 capacity at 1,500 req/s) look features up by entity id. Offline, the training job reads the same feature store with point-in-time joins, so training rows see exactly what serving would have seen.

Trained models go through a registry with an approval gate; serving logs features it actually used so skew can be measured continuously (distribution comparison between logged serving features and training features).

Interviewers probe time-zone and null-handling bugs (testable by computing both paths on a sample), feature logging as the gold standard for training data, and monitoring PSI/KS on features as an early warning.`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 4], ['ms', 'model-server', 2, 5], ['dw', 'data-warehouse', 3, 1, 1], ['train', 'training-job', 4, 1, 1]],
    be: 'c>app app>ms dw>train',
  }),

  'Online Feature Lookups Under Peak Load': P({
    s: 'At peak, the recommendation service makes 60,000 feature lookups/s and p95 latency jumps from 20 ms to 400 ms because every lookup hits a relational database. The model must respond within 80 ms p95. Redesign the online feature path.',
    h: 'Serve features from a low-latency online feature store, fronted by a cache for the hottest entities, instead of the relational DB.',
    ref: 'Online feature serving needs single-digit-millisecond point lookups at high QPS: a key-value online store (Redis, DynamoDB, purpose-built feature stores) with batched multi-get per request. Relational databases are for offline/training data. Caching hot entity features in-process or in Redis further reduces load.',
    rps: 60000, read: 0.95, req: ['feature-store', 'model-server'],
    reqs: [
      ['Serve 60,000 lookups/s', T(60000), 25],
      ['Features come from cache then the feature store', path('model-server', 'redis', 'feature-store'), 25],
      ['No model server talks to Postgres', noEdge('model-server', 'postgres'), 15],
      ['p95 under 80 ms', p95(80), 15],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 3], ['ms', 'model-server', 2, 160], ['cache', 'redis', 3], ['fs', 'feature-store', 4]],
    e: 'c>lb lb>ms ms>cache cache>fs',
    x: `Load balancers (3 × 20,000) spread 60,000 req/s across model servers; each request multi-gets features from Redis (80,000 capacity), which absorbs ~90% of reads, leaving ~8,700 req/s for the online feature store (30,000 capacity).

Latency path: LB 1 + model 30 + Redis 1 + feature store 3 = 35 ms → p95 ≈ 53 ms, inside 80 ms. Postgres stays offline for training data only.

Interviewers probe the model-server fleet cost (often dominant — batching requests helps), cache staleness vs feature freshness, multi-get batching to avoid N round trips, and fallbacks (default feature values) when the store is slow.`,
    br: [['c', 'web-client', 0], ['lb', 'load-balancer', 1, 3], ['ms', 'model-server', 2, 160], ['db', 'postgres', 3, 4]],
    be: 'c>lb lb>ms ms>db',
  }),

  'Freshness SLAs Differ by Feature': P({
    s: 'A marketplace ranking model uses three kinds of features: user lifetime stats (daily is fine), item price/stock (must be fresh within a minute), and session clicks (seconds). Today all are computed by one nightly batch. Ranking serves 3,000 req/s. Design a pipeline where each feature class meets its own freshness SLA without paying streaming costs for everything.',
    h: 'Use a batch job for daily features and a stream processor for fresh ones, both writing into the same online feature store.',
    ref: 'Feature freshness should match business need: batch for slow-moving aggregates, streaming for fast-changing signals, sometimes on-demand computation at request time. A feature store unifies them under one serving API while each feature declares its pipeline and SLA, keeping streaming costs where they matter.',
    rps: 3000, read: 0.5, req: ['batch-job', 'stream-processor', 'feature-store', 'model-server'],
    reqs: [
      ['Serve 3,000 req/s', T(3000), 20],
      ['Fresh features stream into the feature store', path('event-stream', 'stream-processor', 'feature-store'), 20],
      ['Feature store supports streaming freshness', cfg('feature-store', 'freshness', 'Streaming'), 20],
      ['Ranking reads the feature store', path('model-server', 'feature-store'), 20],
      ['Stay within $B/month', B, 20],
    ],
    sol: [['c', 'web-client', 0], ['app', 'app-server', 1, 7], ['ms', 'model-server', 2, 5, -1], ['log', 'event-stream', 2, 1, 1], ['sp', 'stream-processor', 3, 1, 1], ['fs', 'feature-store', 4, 1, 0, { freshness: 'Streaming' }], ['dw', 'data-warehouse', 3, 1, 2], ['b', 'batch-job', 4, 1, 2]],
    e: 'c>app app>ms app>log ms>fs log>sp sp>fs dw>b b>fs',
    x: `7 app servers handle 3,000 req/s, sending each request to ranking (5 model servers, 2,000 capacity for 1,500 req/s) and session/price events to the stream.

Session clicks and price/stock updates are computed by a stream processor into the online feature store within seconds. Lifetime user stats are computed nightly by a batch job over the warehouse and bulk-loaded into the same store. The model server sees one API regardless of how each feature is produced.

Interviewers probe cost (streaming is pricier — only use it where staleness hurts metrics), per-feature freshness monitoring (alert on max age), and on-demand features computed at request time for things like "seconds since last click".`,
    br: [['c', 'web-client', 0], ['app', 'app-server', 1, 7], ['ms', 'model-server', 2, 5], ['fs', 'feature-store', 3], ['dw', 'data-warehouse', 2, 1, 1], ['b', 'batch-job', 3, 1, 1]],
    be: 'c>app app>ms ms>fs dw>b b>fs',
  }),
}
