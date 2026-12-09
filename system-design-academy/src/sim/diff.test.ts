import { describe, expect, it } from 'vitest'
import { parseMermaid, guessType } from '../components/mermaid'
import { toMermaid } from '../components/exporters'
import { diffDesignDetails, diffDesigns } from './diff'
import { COMPONENT_MAP } from '../content/components'

const behaves = (t: string) => COMPONENT_MAP[t]?.base ?? t

describe('mermaid import', () => {
  it('parses shapes, chains, edge labels and replicas', () => {
    const { design } = parseMermaid(`flowchart LR
      user[Browser] --> lb[Load Balancer]
      lb -->|http| api["API service ×4"] --> cache[(Redis)]
      cache -.-> db[(PostgreSQL)]
      api --> q{{Kafka}}`)
    const by = Object.fromEntries(design.nodes.map(n => [n.id, n]))
    expect(by.user.type).toBe('web-client')
    expect(by.lb.type).toBe('load-balancer')
    expect(by.api).toMatchObject({ type: 'app-server', replicas: 4 })
    expect(behaves(by.cache.type)).toBe('redis')
    expect(by.db.type).toBe('postgres')
    expect(design.edges).toEqual(expect.arrayContaining([['user', 'lb'], ['lb', 'api'], ['api', 'cache'], ['cache', 'db']]))
    expect(by.db.x).toBeGreaterThan(by.cache.x)
  })
  it('round-trips our own export', () => {
    const d = { nodes: [{ id: 'c', type: 'web-client', x: 0, y: 0, replicas: 1 }, { id: 'app', type: 'app-server', x: 0, y: 0, replicas: 3 }, { id: 'db', type: 'postgres', x: 0, y: 0, replicas: 1 }], edges: [['c', 'app'], ['app', 'db']] as [string, string][] }
    const back = parseMermaid(toMermaid(d)).design
    expect(back.nodes.map(n => [n.id, n.type, n.replicas])).toEqual([['c', 'web-client', 1], ['app', 'app-server', 3], ['db', 'postgres', 1]])
    expect(back.edges).toEqual(d.edges)
  })
  it('guesses common technologies', () => {
    expect(behaves(guessType('S3 bucket'))).toBe('object-storage')
    expect(guessType('SQS')).toBe('aws-sqs')
    expect(behaves(guessType('SQS'))).toBe('queue')
    expect(guessType('Pinecone')).toBe('vector-db')
    expect(guessType('Lambda')).toBe('aws-lambda')
    expect(guessType('BigQuery')).toBe('gcp-bigquery')
    expect(guessType('Azure Kubernetes Service')).toBe('az-aks')
    expect(guessType('Grafana Loki')).toBe('loki')
  })
  it('rejects empty input', () => expect(() => parseMermaid('flowchart LR')).toThrow())
})

describe('diffDesigns', () => {
  it('reports missing, fewer and extra components', () => {
    const rows = diffDesigns(
      { nodes: [{ type: 'app-server', replicas: 2 }, { type: 'mongodb' }], edges: [] },
      { nodes: [{ type: 'app-server', replicas: 7 }, { type: 'redis' }], edges: [] })
    expect(rows.map(r => [r.type, r.status])).toEqual([['redis', 'missing'], ['app-server', 'fewer'], ['mongodb', 'extra']])
  })
  it('compares directed connections and node config settings', () => {
    const details = diffDesignDetails(
      { nodes: [{ id: 'a1', type: 'app-server', config: { region: 'us-east' } }, { id: 'db1', type: 'postgres' }], edges: [['a1', 'db1']] },
      { nodes: [{ id: 'a', type: 'app-server', config: { region: 'eu-west' } }, { id: 'r', type: 'redis' }, { id: 'd', type: 'postgres' }], edges: [['a', 'r'], ['r', 'd']] },
    )
    expect(details.edges.filter(e => e.status === 'missing').map(e => e.key)).toEqual(['app-server->redis', 'redis->postgres'])
    expect(details.edges.filter(e => e.status === 'extra').map(e => e.key)).toEqual(['app-server->postgres'])
    expect(details.config).toEqual([{ type: 'app-server', label: 'Application Server', setting: 'region', mine: 'us-east', ref: 'eu-west' }])
  })
})
