import { describe, expect, it } from 'vitest'
import { parseArchitecture } from './architect'

describe('parseArchitecture', () => {
  it('extracts, validates and lays out a diagram', () => {
    const reply = 'Some bullets\n```json\n{"title":"Shortener","trafficRps":5000,"nodes":[{"id":"c","type":"web-client"},{"id":"lb","type":"load-balancer","config":{"healthChecks":"Enabled"}},{"id":"app","type":"app-server","replicas":4},{"id":"x","type":"made-up"},{"id":"db","type":"postgres"}],"edges":[["c","lb"],["lb","app"],["app","db"],["app","x"]]}\n```'
    const r = parseArchitecture(reply)
    expect(r.design.nodes.map(n => n.id)).toEqual(['c', 'lb', 'app', 'db'])
    expect(r.dropped).toEqual(['x (made-up)'])
    expect(r.design.edges).toHaveLength(3)
    expect(r.design.nodes.find(n => n.id === 'db')!.x).toBeGreaterThan(r.design.nodes.find(n => n.id === 'app')!.x)
    expect(r.trafficRps).toBe(5000)
  })
  it('rejects replies without a diagram', () => expect(() => parseArchitecture('no json here')).toThrow())
})
