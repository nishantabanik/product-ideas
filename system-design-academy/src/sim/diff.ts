import { COMPONENT_MAP } from '../content/components'

type D = {
  nodes: { id?: string; type: string; replicas?: number; config?: Record<string, unknown> }[]
  edges: [string, string][]
}
export interface DiffRow { type: string; label: string; mine: number; ref: number; status: 'match' | 'missing' | 'extra' | 'fewer' | 'more' }
export interface EdgeDiffRow { key: string; fromLabel: string; toLabel: string; mine: number; ref: number; status: 'match' | 'missing' | 'extra' | 'fewer' | 'more' }
export interface ConfigDiffRow { type: string; label: string; setting: string; mine: string; ref: string }

/** Compares two designs by component type and total instances (ids/positions don't matter). */
export function diffDesigns(mine: D, ref: D): DiffRow[] {
  const count = (d: D) => {
    const m = new Map<string, { nodes: number; inst: number }>()
    for (const n of d.nodes) { const c = m.get(n.type) ?? { nodes: 0, inst: 0 }; c.nodes++; c.inst += Math.max(1, n.replicas ?? 1); m.set(n.type, c) }
    return m
  }
  const a = count(mine), b = count(ref)
  const rows: DiffRow[] = []
  for (const type of new Set([...a.keys(), ...b.keys()])) {
    const mi = a.get(type)?.inst ?? 0, ri = b.get(type)?.inst ?? 0
    const status = !mi ? 'missing' : !ri ? 'extra' : mi === ri ? 'match' : mi < ri ? 'fewer' : 'more'
    rows.push({ type, label: COMPONENT_MAP[type]?.label ?? type, mine: mi, ref: ri, status })
  }
  const order = { missing: 0, fewer: 1, more: 2, extra: 3, match: 4 }
  return rows.sort((x, y) => order[x.status] - order[y.status] || x.label.localeCompare(y.label))
}

const CONFIG_KEYS = ['lbAlgo', 'lbLayer', 'healthCheck', 'stickySessions', 'readAfterWrite', 'region', 'cacheTtl', 'cacheJitter', 'singleFlight', 'dlq', 'retries', 'aclFilter'] as const

/** Compares directed connections (by component type pair) and key node settings. */
export function diffDesignDetails(mine: D, ref: D): { edges: EdgeDiffRow[]; config: ConfigDiffRow[] } {
  const countEdges = (d: D) => {
    const idToType = new Map<string, string>()
    for (const n of d.nodes) if (n.id) idToType.set(n.id, n.type)
    const m = new Map<string, { from: string; to: string; count: number }>()
    for (const [u, v] of d.edges) {
      const from = idToType.get(u) ?? u
      const to = idToType.get(v) ?? v
      const key = `${from}->${to}`
      const cur = m.get(key) ?? { from, to, count: 0 }
      cur.count++
      m.set(key, cur)
    }
    return m
  }
  const ea = countEdges(mine), eb = countEdges(ref)
  const order = { missing: 0, fewer: 1, more: 2, extra: 3, match: 4 }
  const edges: EdgeDiffRow[] = []
  for (const key of new Set([...ea.keys(), ...eb.keys()])) {
    const a = ea.get(key), b = eb.get(key)
    const mc = a?.count ?? 0, rc = b?.count ?? 0
    const from = a?.from ?? b?.from ?? ''
    const to = a?.to ?? b?.to ?? ''
    const status = !mc ? 'missing' : !rc ? 'extra' : mc === rc ? 'match' : mc < rc ? 'fewer' : 'more'
    edges.push({ key, fromLabel: COMPONENT_MAP[from]?.label ?? from, toLabel: COMPONENT_MAP[to]?.label ?? to, mine: mc, ref: rc, status })
  }
  edges.sort((x, y) => order[x.status] - order[y.status] || x.key.localeCompare(y.key))

  const byType = (d: D) => {
    const m = new Map<string, Record<string, unknown>>()
    for (const n of d.nodes) if (n.config && !m.has(n.type)) m.set(n.type, n.config)
    return m
  }
  const ca = byType(mine), cb = byType(ref)
  const config: ConfigDiffRow[] = []
  for (const type of new Set([...ca.keys(), ...cb.keys()])) {
    const a = ca.get(type) ?? {}, b = cb.get(type) ?? {}
    for (const k of CONFIG_KEYS) {
      const mv = a[k] === undefined ? '—' : String(a[k])
      const rv = b[k] === undefined ? '—' : String(b[k])
      if (mv !== rv) config.push({ type, label: COMPONENT_MAP[type]?.label ?? type, setting: k, mine: mv, ref: rv })
    }
  }
  return { edges, config }
}
