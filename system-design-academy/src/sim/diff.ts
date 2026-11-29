import { COMPONENT_MAP } from '../content/components'

type D = { nodes: { type: string; replicas?: number }[]; edges: [string, string][] }
export interface DiffRow { type: string; label: string; mine: number; ref: number; status: 'match' | 'missing' | 'extra' | 'fewer' | 'more' }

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
