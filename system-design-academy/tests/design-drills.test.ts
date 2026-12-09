import { describe, expect, it } from 'vitest'
import { DESIGN_DRILLS, type DrillLevel } from '../src/features/proof-platform/drills'
import { ROLES } from '../src/content/roles'
import { simulate } from '../src/sim/engine'

describe('Design Drills (L1 -> L7) and new SA/AI roles', () => {
  it('provides 21 progressive drills (3 per level across L1..L7) with valid starter designs', () => {
    expect(DESIGN_DRILLS).toHaveLength(21)
    expect(new Set(DESIGN_DRILLS.map(d => d.id)).size).toBe(21)
    for (const lvl of [1, 2, 3, 4, 5, 6, 7] as DrillLevel[]) {
      expect(DESIGN_DRILLS.filter(d => d.level === lvl)).toHaveLength(3)
    }
    for (const d of DESIGN_DRILLS) {
      expect(d.tradeoffOptions.some(o => o.correct)).toBe(true)
      const sim = simulate(
        d.starterDesign.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1 })),
        d.starterDesign.edges.map(([source, target]) => ({ source, target })),
        { trafficRps: 500, readRatio: 0.9, requirements: [] },
      )
      expect(Object.keys(sim.nodes).length).toBe(d.starterDesign.nodes.length)
    }
  })

  it('includes Forward Deployed Engineer, Inference Engineer, and AI Infrastructure Architect roles', () => {
    const ids = ROLES.map(r => r.id)
    expect(ids).toContain('forward-deployed-engineer')
    expect(ids).toContain('inference-engineer')
    expect(ids).toContain('ai-infrastructure-architect')
  })
})
