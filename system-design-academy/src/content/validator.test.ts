import { describe, expect, it } from 'vitest'
import { validateGuide, validateProblem } from './validator'

const baseProblem = {
  id: 'TEST0001', buildId: 'TEST0001', fixId: 'FIX0001', slug: 'test', title: 'Test', track: 'software' as const,
  section: 'Test', level: 'easy' as const, minutes: 10, concepts: ['availability'], playable: true,
  statement: 'Design a resilient service.', hint: 'Add redundancy.', requirements: [{ id: 'r1', text: 'Use two servers', check: { type: 'redundant' as const, component: 'app-server' }, points: 100 }],
  trafficRps: 10, solution: { nodes: [{ id: 'client', type: 'web-client', x: 0, y: 0 }, { id: 'a', type: 'app-server', x: 1, y: 0, replicas: 2 }], edges: [['client', 'a']] as [string, string][], explain: 'Two replicas keep service available.' },
  broken: { nodes: [{ id: 'client', type: 'web-client', x: 0, y: 0 }, { id: 'a', type: 'app-server', x: 1, y: 0 }], edges: [['client', 'a']] as [string, string][] },
}

type TestProblem = typeof baseProblem
const problemWith = (changes: Partial<TestProblem>) => ({ ...baseProblem, ...changes })
const problematicSample = (changes: Partial<TestProblem>) => problemWith(changes) as unknown as Parameters<typeof validateProblem>[0]

const validSample = () => ({
  ...baseProblem,
  solution: { ...baseProblem.solution, nodes: baseProblem.solution.nodes.map(node => ({ ...node })) },
  broken: { ...baseProblem.broken, nodes: baseProblem.broken.nodes.map(node => ({ ...node })) },
})
const incompleteSample = (changes: Partial<TestProblem>) => ({ ...validSample(), ...changes }) as unknown as Parameters<typeof validateProblem>[0]

describe('content quality diagnostics', () => {
  it('keeps structural validity while warning about missing learner materials', () => {
    const problem = incompleteSample({ statement: undefined, hint: undefined, broken: undefined })
    const result = validateProblem(problem)
    expect(result.valid).toBe(true)
    expect(result.warnings).toEqual(expect.arrayContaining(['Add a learner-facing problem statement', 'Playable problem should include a hint', 'Add a broken design to enable Fix mode']))
  })

  it('rejects negative requirement points', () => {
    const result = validateProblem(problematicSample({ requirements: [{ ...baseProblem.requirements[0], points: -1 }] }))
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Requirement points must be finite and non-negative')
  })

  it('reports missing guide references as a quality warning, not schema failure', () => {
    const result = validateGuide({ slug: 'example', title: 'Example', track: 'software', intro: 'Intro', outcome: 'Design a service', labIds: [], chapters: [{ id: 'one', title: 'One', blocks: [{ kind: 'p', text: 'Text' }] }] })
    expect(result.valid).toBe(true)
    expect(result.warnings).toContain('Add at least one traceable reference')
  })
})
