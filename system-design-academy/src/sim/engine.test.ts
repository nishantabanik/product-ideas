import { describe, expect, it } from 'vitest'
import { PROBLEMS } from '../content/problems'
import { COMPONENT_MAP } from '../content/components'
import { simulate } from './engine'

const run = (d: NonNullable<(typeof PROBLEMS)[number]['solution']>, p: (typeof PROBLEMS)[number]) =>
  simulate(d.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config })), d.edges.map(([source, target]) => ({ source, target })), p)

describe('content integrity', () => {
  it('ids are unique', () => expect(new Set(PROBLEMS.map(p => p.id)).size).toBe(PROBLEMS.length))
  it('component types exist', () => {
    for (const p of PROBLEMS) for (const n of [...(p.solution?.nodes ?? []), ...(p.broken?.nodes ?? [])]) expect(COMPONENT_MAP[n.type], `${p.id} ${n.type}`).toBeTruthy()
  })
})

describe('reference solutions score 100, broken designs do not', () => {
  for (const p of PROBLEMS.filter(p => p.playable)) {
    it(p.id, () => {
      const r = run(p.solution!, p)
      expect(r.checks.filter(c => !c.pass).map(c => `${c.req.text}: ${c.detail}`)).toEqual([])
      expect(r.score).toBe(100)
      if (p.broken) expect(run({ ...p.broken, explain: '' }, p).score).toBeLessThan(100)
    })
  }
})

describe('engine basics', () => {
  it('cache absorbs reads', () => {
    const r = simulate(
      [{ id: 'c', type: 'web-client', replicas: 1 }, { id: 'r', type: 'redis', replicas: 1 }, { id: 'db', type: 'postgres', replicas: 1 }],
      [{ source: 'c', target: 'r' }, { source: 'r', target: 'db' }], { trafficRps: 10000, readRatio: 0.9, requirements: [] })
    expect(Math.round(r.nodes.db.inRps)).toBe(1900) // 10000*(0.1*0.9+0.1)
  })
})
