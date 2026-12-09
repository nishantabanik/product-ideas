import { describe, expect, it } from 'vitest'
import { applyQuickFixes, CHAOS_DRILLS, runChaosDrill } from '../src/features/proof-platform/chaos'

describe('Phase 1: Live Chaos & Blast-Radius Drills', () => {
  it('exposes all 6 chaos drills for Cloud, Platform, FDE, and AI/Inference roles', () => {
    expect(CHAOS_DRILLS.map(d => d.id)).toEqual([
      'region-down',
      'cache-flush',
      '10x-spike',
      'dlq-poison',
      'gpu-oom',
      'kv-cache-thrash',
    ])
  })

  it('detects blast radius on a fragile single-replica architecture under 10x spike', () => {
    const res = runChaosDrill(
      [
        { id: 'c', type: 'web-client', replicas: 1 },
        { id: 'app', type: 'app-server', replicas: 1 },
        { id: 'db', type: 'postgres', replicas: 1 },
      ],
      [{ source: 'c', target: 'app' }, { source: 'app', target: 'db' }],
      { trafficRps: 400, readRatio: 0.9, requirements: [] },
      '10x-spike',
    )
    expect(res.survived).toBe(false)
    expect(res.blastRadius.length).toBeGreaterThan(0)
    expect(res.resilienceScore).toBeLessThan(80)
  })

  it('passes region-down drill when critical compute/db nodes are redundant with LB + cache', () => {
    const res = runChaosDrill(
      [
        { id: 'c', type: 'web-client', replicas: 1 },
        { id: 'lb', type: 'load-balancer', replicas: 2 },
        { id: 'cache', type: 'redis', replicas: 2 },
        { id: 'app', type: 'app-server', replicas: 6 },
        { id: 'db', type: 'postgres', replicas: 2 },
      ],
      [
        { source: 'c', target: 'lb' },
        { source: 'lb', target: 'cache' },
        { source: 'lb', target: 'app' },
        { source: 'app', target: 'db' },
      ],
      { trafficRps: 1000, readRatio: 0.9, requirements: [] },
      'region-down',
    )
    expect(res.survived).toBe(true)
    expect(res.blastRadius).toHaveLength(0)
    expect(res.resilienceScore).toBeGreaterThanOrEqual(80)
  })

  it('uses LLM-aware latency SLO and passes gpu-oom on a properly sized AI inference cluster', () => {
    const res = runChaosDrill(
      [
        { id: 'c1', type: 'web-client', replicas: 1 },
        { id: 'rl1', type: 'rate-limiter', replicas: 2 },
        { id: 'gw1', type: 'llm-gateway', replicas: 2 },
        { id: 'cache1', type: 'redis', replicas: 2 },
        { id: 'llm1', type: 'llm', replicas: 14 },
      ],
      [
        { source: 'c1', target: 'rl1' },
        { source: 'rl1', target: 'gw1' },
        { source: 'gw1', target: 'cache1' },
        { source: 'gw1', target: 'llm1' },
      ],
      { trafficRps: 120, readRatio: 0.8, requirements: [] },
      'gpu-oom',
    )
    expect(res.latencySloMs).toBeGreaterThanOrEqual(2000)
    expect(res.survived).toBe(true)
    expect(res.blastRadius).toHaveLength(0)
  })

  it('quick-fix mitigations improve resilience score on fragile architectures', () => {
    const baseNodes = [
      { id: 'c', type: 'web-client', replicas: 1 },
      { id: 'app', type: 'app-server', replicas: 1 },
      { id: 'db', type: 'postgres', replicas: 1 },
    ]
    const baseEdges = [{ source: 'c', target: 'app' }, { source: 'app', target: 'db' }]
    const before = runChaosDrill(baseNodes, baseEdges, { trafficRps: 400, readRatio: 0.9, requirements: [] }, '10x-spike')
    const fixed = applyQuickFixes(baseNodes, baseEdges, ['scale-2x', 'add-limiter', 'add-cache', 'add-queue'])
    const after = runChaosDrill(fixed.nodes, fixed.edges, { trafficRps: 400, readRatio: 0.9, requirements: [] }, '10x-spike')
    expect(after.resilienceScore).toBeGreaterThan(before.resilienceScore)
  })
})
