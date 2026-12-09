import { COMPONENT_MAP } from '../../content/components'
import type { Problem } from '../../content/types'
import { simulate, type NodeResult, type SimEdge, type SimNode, type SimResult } from '../../sim/engine'

export type ChaosDrillId =
  | 'region-down'
  | 'cache-flush'
  | '10x-spike'
  | 'dlq-poison'
  | 'gpu-oom'
  | 'kv-cache-thrash'

export interface ChaosDrill {
  id: ChaosDrillId
  title: string
  roles: string[]
  summary: string
  faultEffect: string
  whyItMatters: string
  howArchitectsFix: string
}

export const CHAOS_DRILLS: ChaosDrill[] = [
  {
    id: 'region-down',
    title: 'Primary Region Outage',
    roles: ['Cloud SA', 'Platform SA'],
    summary: 'Sudden loss of a primary availability zone or region.',
    faultEffect: 'Multi-replica nodes lose 1 replica; surviving paths absorb 1.5x failover traffic.',
    whyItMatters: 'Single-replica databases and app servers are single points of failure. In real AWS/GCP AZ outages, surviving zones immediately receive shifted traffic.',
    howArchitectsFix: 'Run >=2 replicas across AZs, place a Load Balancer in front, and keep headroom (<60% steady-state utilization) for failover.',
  },
  {
    id: 'cache-flush',
    title: 'Cache Stampede / Cold Flush',
    roles: ['Cloud SA', 'Backend', 'FDE'],
    summary: 'Unexpected Redis/CDN flush under peak read traffic.',
    faultEffect: 'Caches temporarily pass 100% of reads straight to origin databases.',
    whyItMatters: 'A cold cache sends 10x more queries to PostgreSQL/MySQL at once, causing connection-pool exhaustion and cascading timeouts.',
    howArchitectsFix: 'Size origin DBs or read replicas for miss bursts, use request coalescing (singleflight), and stagger TTLs with jitter.',
  },
  {
    id: '10x-spike',
    title: '10x Viral Traffic Spike',
    roles: ['Platform SA', 'Cloud SA', 'FDE'],
    summary: 'Unannounced 10x surge in incoming client requests.',
    faultEffect: 'Ingress jumps 10x (capped at 4x if an edge Rate Limiter / Gateway is present).',
    whyItMatters: 'Without edge load shedding, a viral spike saturates compute and corrupts tail latency for every user on the platform.',
    howArchitectsFix: 'Add an edge Rate Limiter / API Gateway to shed excess traffic, autoscale stateless compute, and buffer writes with a queue.',
  },
  {
    id: 'dlq-poison',
    title: 'Poison-Pill Queue Backlog',
    roles: ['Platform SA', 'FDE'],
    summary: 'Malformed payloads blocking async workers without DLQ isolation.',
    faultEffect: 'Retry storms multiply effective load 2.5x (reduced to 1.4x when buffered by a Queue/DLQ).',
    whyItMatters: 'In customer integrations (FDE) and event platforms, one bad message retried infinitely blocks valid jobs and starves downstream DBs.',
    howArchitectsFix: 'Place Kafka/SQS with a Dead-Letter Queue (DLQ) in front of workers, cap retries with exponential backoff, and scale worker replicas.',
  },
  {
    id: 'gpu-oom',
    title: 'GPU OOM / Node Eviction',
    roles: ['AI SA', 'Inference', 'AI Infra'],
    summary: 'Spot-GPU preemption or OOM kill on model serving replicas.',
    faultEffect: 'LLM / model-server replicas drop by 50% while traffic surges 1.8x from retries.',
    whyItMatters: 'Large model weights take minutes to reload; losing half a GPU pool without spare capacity spikes TTFT and drops active streams.',
    howArchitectsFix: 'Front GPU pools with an LLM Gateway + prompt cache, keep >=2x replica headroom, and route fallback traffic to smaller models.',
  },
  {
    id: 'kv-cache-thrash',
    title: 'KV-Cache Thrash (Long Context)',
    roles: ['AI SA', 'Inference', 'AI Infra'],
    summary: '32k+ context requests exhausting KV-cache memory.',
    faultEffect: 'Cache is bypassed and effective inference load jumps 4x.',
    whyItMatters: 'Long prompts blow up GPU VRAM via KV-cache growth, reducing batch size and degrading tokens/sec across all tenants.',
    howArchitectsFix: 'Enforce token/context limits at the LLM Gateway, cache shared system prefixes in Redis, and scale serving replicas.',
  },
]

export interface MitigationCheck {
  label: string
  present: boolean
  hint: string
}

export interface NodeHealth extends NodeResult {
  status: 'healthy' | 'warn' | 'overloaded'
}

export interface ChaosResult {
  drill: ChaosDrill
  baseline: SimResult
  faulted: SimResult
  latencySloMs: number
  survived: boolean
  resilienceScore: number
  allNodes: NodeHealth[]
  blastRadius: NodeHealth[]
  mitigations: MitigationCheck[]
}

export type QuickFixId = 'scale-2x' | 'add-limiter' | 'add-cache' | 'add-queue'

export function applyQuickFixes(
  nodes: SimNode[],
  edges: SimEdge[],
  fixes: QuickFixId[],
): { nodes: SimNode[]; edges: SimEdge[] } {
  let nextNodes = nodes.map(n => ({ ...n }))
  let nextEdges = edges.map(e => ({ ...e }))
  const clients = nextNodes.filter(n => COMPONENT_MAP[n.type]?.category === 'client')
  const firstCompute = nextNodes.find(n => COMPONENT_MAP[n.type]?.category === 'compute')

  if (fixes.includes('scale-2x')) {
    nextNodes = nextNodes.map(n => {
      const cat = COMPONENT_MAP[n.type]?.category
      return cat === 'client' ? n : { ...n, replicas: Math.max(2, (n.replicas ?? 1) * 2) }
    })
  }
  if (fixes.includes('add-limiter') && !nextNodes.some(n => /rate-limiter/i.test(n.type))) {
    const id = 'fix-rl'
    nextNodes.push({ id, type: 'rate-limiter', replicas: 2 })
    if (clients.length && firstCompute) {
      nextEdges = nextEdges.filter(e => !(e.source === clients[0].id && e.target === firstCompute.id))
      nextEdges.push({ source: clients[0].id, target: id }, { source: id, target: firstCompute.id })
    }
  }
  if (fixes.includes('add-cache') && !nextNodes.some(n => COMPONENT_MAP[n.type]?.hitRatio != null)) {
    const id = 'fix-redis'
    nextNodes.push({ id, type: 'redis', replicas: 2 })
    if (firstCompute) nextEdges.push({ source: firstCompute.id, target: id })
  }
  if (fixes.includes('add-queue') && !nextNodes.some(n => COMPONENT_MAP[n.type]?.category === 'messaging')) {
    const id = 'fix-queue'
    nextNodes.push({ id, type: 'kafka', replicas: 2 })
    if (firstCompute) nextEdges.push({ source: firstCompute.id, target: id })
  }
  return { nodes: nextNodes, edges: nextEdges }
}

function hasAny(nodes: SimNode[], predicate: (n: SimNode) => boolean) {
  return nodes.some(predicate)
}

function collectMitigations(nodes: SimNode[]): MitigationCheck[] {
  const hasRedundancy = hasAny(nodes, n => {
    const cat = COMPONENT_MAP[n.type]?.category
    return (cat === 'compute' || cat === 'database') && (n.replicas ?? 1) >= 2
  })
  const hasEdgeGuard = hasAny(nodes, n => /rate-limiter|load-balancer|api-gateway|llm-gateway|elb|alb|waf/i.test(n.type))
  const hasCache = hasAny(nodes, n => COMPONENT_MAP[n.type]?.hitRatio != null)
  const hasQueue = hasAny(nodes, n => COMPONENT_MAP[n.type]?.category === 'messaging' || /kafka|sqs|rabbitmq|pubsub|event/i.test(n.type))

  return [
    { label: 'Multi-replica redundancy (>=2)', present: hasRedundancy, hint: 'Scale critical compute/DB nodes to >=2 replicas to survive node or AZ loss.' },
    { label: 'Ingress LB / Rate Limiter / Gateway', present: hasEdgeGuard, hint: 'Add a Load Balancer, API Gateway, or Rate Limiter to shed excess load.' },
    { label: 'Caching layer (CDN / Redis)', present: hasCache, hint: 'Add a CDN or Redis cache to absorb read spikes.' },
    { label: 'Async queue / DLQ buffering', present: hasQueue, hint: 'Decouple heavy/failing writes with a Queue or Event Bus.' },
  ]
}

/**
 * Deterministically injects a chaos fault against the existing simulator engine.
 * Does not mutate caller nodes or edges.
 */
export function runChaosDrill(
  nodes: SimNode[],
  edges: SimEdge[],
  problem: Pick<Problem, 'trafficRps' | 'readRatio' | 'requirements'>,
  drillId: ChaosDrillId,
): ChaosResult {
  const drill = CHAOS_DRILLS.find(d => d.id === drillId) ?? CHAOS_DRILLS[0]
  const baseline = simulate(nodes, edges, problem)
  const baseRps = problem.trafficRps ?? 1000
  const hasLlmWorkload = hasAny(nodes, n => /llm|model-server|video-transcoder/i.test(n.type))
  const latencySloMs = hasLlmWorkload ? Math.max(2000, Math.round(baseline.p95 * 1.5)) : 500

  let faultNodes = nodes.map(n => ({ ...n }))
  let faultRps = baseRps

  if (drillId === 'region-down') {
    faultNodes = faultNodes.map(n => {
      const cat = COMPONENT_MAP[n.type]?.category
      if (cat === 'client') return n
      if ((n.replicas ?? 1) > 1) return { ...n, replicas: Math.max(1, n.replicas - 1) }
      return n
    })
    faultRps = Math.round(baseRps * 1.5)
  } else if (drillId === 'cache-flush') {
    faultNodes = faultNodes.map(n => (COMPONENT_MAP[n.type]?.hitRatio != null ? { ...n, type: 'api-gateway' } : n))
  } else if (drillId === '10x-spike') {
    const hasLimiter = hasAny(faultNodes, n => /rate-limiter|waf|api-gateway|llm-gateway/i.test(n.type))
    faultRps = hasLimiter ? Math.round(baseRps * 4) : baseRps * 10
  } else if (drillId === 'dlq-poison') {
    const hasQueue = hasAny(faultNodes, n => COMPONENT_MAP[n.type]?.category === 'messaging')
    faultRps = hasQueue ? Math.round(baseRps * 1.4) : Math.round(baseRps * 2.5)
  } else if (drillId === 'gpu-oom') {
    faultNodes = faultNodes.map(n => (/llm|model|inference|gpu|embedding|reranker/i.test(n.type) ? { ...n, replicas: Math.max(1, Math.floor((n.replicas ?? 1) / 2)) } : n))
    faultRps = Math.round(baseRps * 1.5)
  } else if (drillId === 'kv-cache-thrash') {
    faultNodes = faultNodes.map(n => (COMPONENT_MAP[n.type]?.hitRatio != null ? { ...n, type: 'api-gateway' } : n))
    faultRps = baseRps * 3
  }

  const faulted = simulate(faultNodes, edges, problem, faultRps)
  const allNodes: NodeHealth[] = Object.values(faulted.nodes).map(n => ({
    ...n,
    status: n.util > 1 ? 'overloaded' : n.util > 0.75 ? 'warn' : 'healthy',
  }))
  const blastRadius = allNodes.filter(n => n.status === 'overloaded')
  const mitigations = collectMitigations(nodes)
  const mitigationBonus = mitigations.filter(m => m.present).length * 10

  const overloadPenalty = Math.min(60, blastRadius.length * 18)
  const latencyPenalty = faulted.p95 > latencySloMs ? 25 : faulted.p95 > latencySloMs * 0.6 ? 8 : 0
  const resilienceScore = Math.max(0, Math.min(100, 60 + mitigationBonus - overloadPenalty - latencyPenalty))
  const survived = nodes.length > 0 && blastRadius.length === 0 && faulted.p95 <= latencySloMs

  return {
    drill,
    baseline,
    faulted,
    latencySloMs,
    survived,
    resilienceScore,
    allNodes,
    blastRadius,
    mitigations,
  }
}
