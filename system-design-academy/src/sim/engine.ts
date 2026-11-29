import { COMPONENT_MAP } from '../content/components'
import type { Problem, Requirement } from '../content/types'
import { defaultsFor } from '../content/configs'

export interface SimNode { id: string; type: string; replicas: number; config?: Record<string, string> }
export interface SimEdge { source: string; target: string }

export interface NodeResult { id: string; type: string; inRps: number; capacity: number; util: number; cost: number }
export interface CheckResult { req: Requirement; pass: boolean; earned: number; detail: string }
export interface SimResult {
  nodes: Record<string, NodeResult>
  edgeRps: Record<string, number> // key `${s}->${t}`
  totalCost: number
  p95: number
  checks: CheckResult[]
  score: number
  bottleneck?: NodeResult
  warnings: string[]
}

const isClient = (t: string) => COMPONENT_MAP[t]?.category === 'client'
const isCache = (t: string) => COMPONENT_MAP[t]?.hitRatio != null

/**
 * Deterministic flow simulation over a DAG (cycles are cut).
 * Traffic enters at client nodes, splits evenly over outgoing edges; caches pass only misses + writes.
 */
export function simulate(nodes: SimNode[], edges: SimEdge[], p: Pick<Problem, 'trafficRps' | 'readRatio' | 'requirements'>, overrideRps?: number): SimResult {
  const rps = overrideRps ?? p.trafficRps ?? 1000
  const readRatio = p.readRatio ?? 0.9
  const byId = new Map(nodes.map(n => [n.id, n]))
  const out = new Map<string, string[]>()
  const indeg = new Map<string, number>(nodes.map(n => [n.id, 0]))
  for (const e of edges) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue
    out.set(e.source, [...(out.get(e.source) ?? []), e.target])
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1)
  }
  // Kahn topological order; leftover nodes (cycles) appended
  const order: string[] = []
  const q = [...nodes.filter(n => indeg.get(n.id) === 0).map(n => n.id)]
  const deg = new Map(indeg)
  while (q.length) {
    const id = q.shift()!
    order.push(id)
    for (const t of out.get(id) ?? []) { deg.set(t, deg.get(t)! - 1); if (deg.get(t) === 0) q.push(t) }
  }
  const warnings: string[] = []
  if (order.length < nodes.length) {
    warnings.push('Cycle detected: some edges were ignored for traffic flow.')
    for (const n of nodes) if (!order.includes(n.id)) order.push(n.id)
  }

  const inRps = new Map<string, number>(nodes.map(n => [n.id, 0]))
  const clients = nodes.filter(n => isClient(n.type))
  if (clients.length === 0 && nodes.length) warnings.push('Add a client so traffic has somewhere to start.')
  for (const c of clients) inRps.set(c.id, rps / clients.length)
  // Roots that are not clients but have no inbound (schedulers, training jobs) get nominal load 0.
  const edgeRps: Record<string, number> = {}
  const pos = new Map(order.map((id, i) => [id, i]))
  for (const id of order) {
    const n = byId.get(id)!
    let pass = inRps.get(id)!
    if (isCache(n.type)) {
      const hit = COMPONENT_MAP[n.type]?.hitRatio ?? 0.9
      pass = pass * ((1 - hit) * readRatio + (1 - readRatio))
    }
    const targets = (out.get(id) ?? []).filter(t => pos.get(t)! > pos.get(id)!)
    if (!targets.length) continue
    const share = pass / targets.length
    for (const t of targets) {
      inRps.set(t, inRps.get(t)! + share)
      edgeRps[`${id}->${t}`] = share
    }
  }

  const results: Record<string, NodeResult> = {}
  let totalCost = 0
  for (const n of nodes) {
    const def = COMPONENT_MAP[n.type]
    const replicas = Math.max(1, n.replicas || 1)
    const capacity = (def?.capacityRps ?? 1000) * replicas
    const r = inRps.get(n.id)!
    const cost = (def?.costPerMonth ?? 0) * replicas
    totalCost += cost
    results[n.id] = { id: n.id, type: n.type, inRps: r, capacity, util: capacity ? r / capacity : 0, cost }
  }

  // longest latency path from any client (DP over topo order)
  const lat = new Map<string, number>()
  for (const id of order) {
    const n = byId.get(id)!
    const own = COMPONENT_MAP[n.type]?.latencyMs ?? 0
    const util = results[id].util
    // overloaded nodes queue: latency blows up
    const inflated = own * (util > 1 ? 10 : 1)
    const best = lat.get(id) ?? (isClient(n.type) ? 0 : -Infinity)
    if (best === -Infinity) continue
    const here = best + inflated
    lat.set(id, here)
    for (const t of out.get(id) ?? []) if (pos.get(t)! > pos.get(id)!) lat.set(t, Math.max(lat.get(t) ?? -Infinity, here))
  }
  const p95 = Math.round(Math.max(0, ...[...lat.values()].filter(Number.isFinite)) * 1.5)

  const bottleneck = Object.values(results).filter(r => r.inRps > 0).sort((a, b) => b.util - a.util)[0]
  // A design only earns points if traffic actually flows from a client into at least one real component.
  const carries = nodes.some(n => !isClient(n.type) && (inRps.get(n.id) ?? 0) > 0)
  const checks = (p.requirements ?? []).map(req => {
    const c = evaluate(req, nodes, edges, results, totalCost, p95, out, byId)
    return carries ? c : { ...c, pass: false, earned: 0, detail: 'No traffic flows: connect a client to your components.' }
  })
  const score = checks.reduce((s, c) => s + c.earned, 0)
  return { nodes: results, edgeRps, totalCost, p95, checks, score, bottleneck, warnings }
}

// Branded services satisfy their generic lab role, but never another provider's specific service requirement.
const matchesType = (actual: string | undefined, expected: string) => actual === expected || !!actual && COMPONENT_MAP[actual]?.base === expected

function evaluate(
  req: Requirement, nodes: SimNode[], edges: SimEdge[], res: Record<string, NodeResult>,
  cost: number, p95: number, out: Map<string, string[]>, byId: Map<string, SimNode>,
): CheckResult {
  const ck = req.check
  const ok = (pass: boolean, detail: string): CheckResult => ({ req, pass, earned: pass ? req.points : 0, detail })
  const maxU = Math.max(0, ...Object.values(res).map(r => r.util))
  const hot = Object.values(res).sort((a, b) => b.util - a.util)[0]
  const name = (r?: NodeResult) => (r ? `${COMPONENT_MAP[r.type]?.label ?? r.type} (${r.id})` : '—')
  switch (ck.type) {
    case 'throughput':
      return ok(nodes.length > 0 && maxU <= 1, maxU <= 1 ? `Peak utilisation ${(maxU * 100).toFixed(0)}%` : `${name(hot)} overloaded at ${(hot.util * 100).toFixed(0)}%`)
    case 'maxUtil':
      return ok(nodes.length > 0 && maxU * 100 <= ck.pct, `Hottest node ${name(hot)} at ${(maxU * 100).toFixed(0)}% (limit ${ck.pct}%)`)
    case 'budget':
      return ok(nodes.length > 0 && cost <= ck.usd, `$${cost.toLocaleString()} / $${ck.usd.toLocaleString()} per month`)
    case 'p95':
      return ok(nodes.length > 0 && p95 <= ck.ms, `Estimated p95 ${p95}ms (target ≤ ${ck.ms}ms)`)
    case 'hasComponent': {
      const n = nodes.filter(x => matchesType(x.type, ck.component)).length
      return ok(n >= (ck.min ?? 1), `${n} × ${COMPONENT_MAP[ck.component]?.label ?? ck.component}`)
    }
    case 'redundant': {
      const ns = nodes.filter(x => matchesType(x.type, ck.component))
      const total = ns.reduce((s, x) => s + Math.max(1, x.replicas || 1), 0)
      return ok(total >= 2, `${total} instance(s) of ${COMPONENT_MAP[ck.component]?.label ?? ck.component}`)
    }
    case 'noEdge': {
      const bad = edges.find(e => matchesType(byId.get(e.source)?.type, ck.from) && matchesType(byId.get(e.target)?.type, ck.to))
      return ok(!bad, bad ? `Forbidden direct edge ${ck.from} → ${ck.to}` : `No direct ${ck.from} → ${ck.to} edge`)
    }
    case 'config': {
      const hit = nodes.some(n => matchesType(n.type, ck.component) && ({ ...defaultsFor(n.type), ...n.config })[ck.key] === ck.value)
      const lbl = COMPONENT_MAP[ck.component]?.label ?? ck.component
      return ok(hit, hit ? `${lbl}: ${ck.key} = ${ck.value}` : `Open ${lbl} → Details and set ${ck.key} to "${ck.value}"`)
    }
    case "path": {
      const through = ck.through
      const found = nodes.filter(n => isClient(n.type)).some(c => walk(c.id, 0, new Set()))
      function walk(id: string, idx: number, seen: Set<string>): boolean {
        if (seen.has(id)) return false
        seen.add(id)
        const t = byId.get(id)!.type
        const next = matchesType(t, through[idx]) ? idx + 1 : idx
        if (next === through.length) return true
        return (out.get(id) ?? []).some(x => walk(x, next, new Set(seen)))
      }
      return ok(found, found ? `Path through ${ck.through.join(' → ')}` : `Missing path ${ck.through.join(' → ')}`)
    }
  }
}
