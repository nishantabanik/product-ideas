import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BRAND_GROUPS, BRAND_SPECS, ICON_LOADERS, IMAGE_ICONS, INLINE_ICONS } from './brand.generated'
import { COMPONENTS, COMPONENT_MAP } from './components'
import { simulate } from '../sim/engine'
import { parseArchitecture } from '../ai/architect'
import type { Requirement } from './types'

describe('brand catalog', () => {
  it('has every requested section', () => {
    expect(BRAND_GROUPS.map(g => g.id)).toEqual(['aws', 'azure', 'gcp', 'platform', 'data', 'observability', 'cicd', 'security'])
    for (const g of BRAND_GROUPS) expect(BRAND_SPECS.filter(b => b.group === g.id).length, g.id).toBeGreaterThanOrEqual(10)
  })
  it('every component resolves to an official icon that exists', () => {
    for (const b of BRAND_SPECS) {
      const ok = !!ICON_LOADERS[b.icon] || !!INLINE_ICONS[b.icon] || (IMAGE_ICONS[b.icon] && existsSync(join(process.cwd(), 'public', IMAGE_ICONS[b.icon].src)))
      expect(ok, `${b.id} → ${b.icon}`).toBe(true)
    }
  })
  it('every packaged icon imports and renders as SVG', async () => {
    for (const [key, load] of Object.entries(ICON_LOADERS)) {
      const m = await load()
      const svg = renderToStaticMarkup(createElement(m.default, { width: 24, height: 24 }))
      expect(svg, key).toMatch(/^<svg\b/)
      expect(svg, key).toContain('viewBox=')
    }
  })
  it('ids are unique and inherit a real base behaviour', () => {
    expect(new Set(COMPONENTS.map(c => c.type)).size).toBe(COMPONENTS.length)
    for (const b of BRAND_SPECS) expect(COMPONENT_MAP[b.id].base && COMPONENT_MAP[COMPONENT_MAP[b.id].base!], b.id).toBeTruthy()
  })
  it('real services simulate like their base (CloudFront caches like a CDN)', () => {
    const run = (cdn: string) => simulate(
      [{ id: 'c', type: 'web-client', replicas: 1 }, { id: 'e', type: cdn, replicas: 1 }, { id: 's', type: 'aws-s3', replicas: 1 }],
      [{ source: 'c', target: 'e' }, { source: 'e', target: 's' }], { trafficRps: 10000, readRatio: 0.9, requirements: [] })
    expect(run('aws-cloudfront').nodes.s.inRps).toBeCloseTo(run('cdn').nodes.s.inRps)
    expect(run('aws-cloudfront').nodes.s.inRps).toBeLessThan(2000)
  })
  it('cloud services satisfy generic lab requirements without matching other vendors', () => {
    const checks: Requirement['check'][] = [
      { type: 'hasComponent', component: 'app-server' },
      { type: 'redundant', component: 'app-server' },
      { type: 'config', component: 'load-balancer', key: 'healthChecks', value: 'Enabled' },
      { type: 'path', through: ['load-balancer', 'app-server', 'postgres'] },
      { type: 'hasComponent', component: 'az-vm' },
      { type: 'noEdge', from: 'app-server', to: 'postgres' },
    ]
    const result = simulate([
      { id: 'c', type: 'web-client', replicas: 1 },
      { id: 'lb', type: 'aws-elb', replicas: 1, config: { healthChecks: 'Enabled' } },
      { id: 'app', type: 'aws-ec2', replicas: 2 },
      { id: 'db', type: 'aws-rds', replicas: 1 },
    ], [{ source: 'c', target: 'lb' }, { source: 'lb', target: 'app' }, { source: 'app', target: 'db' }], {
      trafficRps: 100,
      requirements: checks.map((check, i) => ({ id: String(i), text: 'check', points: 10, check })),
    })
    expect(result.checks.map(c => c.pass)).toEqual([true, true, true, true, false, false])
  })
})

describe('AI diagram direction', () => {
  it('keeps the stated flow and flips edges that point into a client', () => {
    const r = parseArchitecture('```json\n{"nodes":[{"id":"u","type":"web-client"},{"id":"cf","type":"aws-cloudfront"},{"id":"fn","type":"aws-lambda"},{"id":"db","type":"aws-dynamodb"}],"edges":[["cf","u"],["cf","fn"],["fn","db"]]}\n```')
    expect(r.design.edges).toEqual([['u', 'cf'], ['cf', 'fn'], ['fn', 'db']])
    const x = Object.fromEntries(r.design.nodes.map(n => [n.id, n.x]))
    expect(x.u).toBeLessThan(x.cf); expect(x.cf).toBeLessThan(x.fn); expect(x.fn).toBeLessThan(x.db)
  })
})
