import { describe, expect, it } from 'vitest'
import { CASE_STUDIES, CLOUD_PROVIDERS, GUIDES, PROBLEMS, TRACKS, cloudProviderById, guideBySlug, groupsFor, labsFor, problemById } from './index'
import { COMPONENT_MAP } from './components'
import { BRAND_SPECS } from './brand.generated'
import { simulate } from '../sim/engine'

describe('M2/M3 track curriculum & count targets', () => {
  it('meets target counts for the five domain tracks and Security', () => {
    expect(TRACKS.map(t => t.id)).toEqual(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])

    const swGuides = GUIDES.filter(g => g.track === 'software')
    const swProbs = PROBLEMS.filter(p => p.track === 'software')
    expect(swGuides.length).toBeGreaterThanOrEqual(41)
    expect(swProbs.length).toBeGreaterThanOrEqual(151)

    const mlGuides = GUIDES.filter(g => g.track === 'ml')
    const mlProbs = PROBLEMS.filter(p => p.track === 'ml')
    expect(mlGuides.length).toBeGreaterThanOrEqual(18)
    expect(mlProbs.length).toBeGreaterThanOrEqual(60)

    const llmGuides = GUIDES.filter(g => g.track === 'llm')
    const llmProbs = PROBLEMS.filter(p => p.track === 'llm')
    expect(llmGuides.length).toBeGreaterThanOrEqual(15)
    expect(llmProbs.length).toBeGreaterThanOrEqual(17)

    const agGuides = GUIDES.filter(g => g.track === 'agentic')
    const agProbs = PROBLEMS.filter(p => p.track === 'agentic')
    const agPlay = agProbs.filter(p => p.playable)
    expect(agGuides.length).toBeGreaterThanOrEqual(12)
    expect(agGuides.length).toBeLessThanOrEqual(18)
    expect(agProbs.length).toBeGreaterThanOrEqual(40)
    expect(agProbs.length).toBeLessThanOrEqual(50)
    expect(agPlay.length).toBeGreaterThanOrEqual(9)
    expect(agPlay.length).toBeLessThanOrEqual(15)

    const cldGuides = GUIDES.filter(g => g.track === 'cloud')
    const cldProbs = PROBLEMS.filter(p => p.track === 'cloud')
    const cldPlay = cldProbs.filter(p => p.playable)
    expect(cldGuides.length).toBeGreaterThanOrEqual(12)
    expect(cldGuides.length).toBeLessThanOrEqual(18)
    expect(cldProbs.length).toBeGreaterThanOrEqual(40)
    expect(cldProbs.length).toBeLessThanOrEqual(50)
    expect(cldPlay.length).toBe(cldProbs.length)

    const securityGuides = GUIDES.filter(g => g.track === 'security')
    const securityProblems = PROBLEMS.filter(p => p.track === 'security')
    expect(securityGuides.length).toBeGreaterThanOrEqual(10)
    expect(securityProblems.length).toBeGreaterThanOrEqual(8)
    expect(new Set(securityGuides.map(g => g.group)).size).toBeGreaterThanOrEqual(7)
    expect(groupsFor('security').some(group => group.tier === 'Expert')).toBe(true)
    for (const guide of securityGuides) {
      expect(guide.references?.length, guide.slug).toBeGreaterThan(0)
      expect(guide.chapters.length, guide.slug).toBeGreaterThanOrEqual(2)
    }
  })

  it('provides separate AWS, Azure, and GCP Design, Migration, Landing Zone, and 6 Architecture Stages', () => {
    expect(CLOUD_PROVIDERS.map(p => p.id)).toEqual(['aws', 'azure', 'gcp'])
    const expectedStages = ['architecture', 'migration', 'landing-zone', 'networking', 'identity-security', 'operations']

    for (const id of ['aws', 'azure', 'gcp'] as const) {
      const p = cloudProviderById(id)!
      expect(p).toBeTruthy()
      expect(p.design.framework.trim().length).toBeGreaterThan(0)
      expect(p.design.pillars.length).toBeGreaterThanOrEqual(id === 'aws' ? 6 : 5)
      for (const pillar of p.design.pillars) {
        expect(pillar.name.trim().length).toBeGreaterThan(0)
        expect(pillar.focus.trim().length).toBeGreaterThan(0)
      }
      expect(p.migration.methodology.trim().length).toBeGreaterThan(0)
      expect(p.migration.phases.length).toBeGreaterThanOrEqual(3)
      expect(p.migration.strategies.length).toBeGreaterThan(0)
      expect(p.landingZone.framework.trim().length).toBeGreaterThan(0)
      expect(p.landingZone.hierarchy.length).toBeGreaterThanOrEqual(2)
      expect(p.landingZone.guardrails.length).toBeGreaterThan(0)
      expect(p.stages.map(s => s.id)).toEqual(expectedStages)
      for (const st of p.stages) {
        expect(st.checklist.length).toBeGreaterThan(0)
        expect(st.services.length).toBeGreaterThan(0)
        for (const svc of st.services) {
          expect(COMPONENT_MAP[svc], `${id}/${st.id}: unregistered service ${svc}`).toBeDefined()
        }
        expect(st.decisions.length).toBeGreaterThan(0)
        for (const d of st.decisions) {
          expect(d.options.some(o => o.correct), `${id}/${st.id}: missing correct option`).toBe(true)
          expect(d.options.some(o => !o.correct && o.rationale.trim().length > 10), `${id}/${st.id}: missing wrong rationale`).toBe(true)
        }
        for (const slug of st.guideSlugs ?? []) expect(guideBySlug(slug), `${id}/${st.id}:${slug}`).toBeTruthy()
        for (const pid of st.problemIds ?? []) expect(problemById(pid), `${id}/${st.id}:${pid}`).toBeTruthy()
      }
    }
  })

  it('provides all 6 production case studies with valid metrics, layers, prompts, and curriculum links', () => {
    expect(CASE_STUDIES.map(c => c.id)).toEqual(['uber', 'netflix', 'discord', 'stripe', 'twitter-x', 'whatsapp'])
    for (const cs of CASE_STUDIES) {
      expect(cs.scaleMetrics.length).toBeGreaterThanOrEqual(2)
      for (const m of cs.scaleMetrics) {
        expect(m.label.trim().length).toBeGreaterThan(0)
        expect(m.value.trim().length).toBeGreaterThan(0)
      }
      expect(cs.layers.length).toBeGreaterThanOrEqual(2)
      expect(cs.layers.every(l => l.components.length > 0)).toBe(true)
      expect(cs.tradeoffs.length).toBeGreaterThan(0)
      expect(cs.failureModes.length).toBeGreaterThan(0)
      expect(cs.promptQuestion.trim().length).toBeGreaterThan(0)
      expect(cs.modelAnswer.trim().length).toBeGreaterThan(20)
      for (const slug of cs.relatedGuideSlugs) expect(guideBySlug(slug), `${cs.id}:${slug}`).toBeTruthy()
      for (const pid of cs.relatedProblemIds) expect(problemById(pid), `${cs.id}:${pid}`).toBeTruthy()
    }
  })

  it('keeps every roadmap group and its labs on the selected track', () => {
    for (const track of TRACKS) {
      for (const group of groupsFor(track.id)) {
        expect(group.guides.length).toBeGreaterThan(0)
        for (const guide of group.guides) {
          expect(guide.track).toBe(track.id)
          for (const lab of labsFor(guide)) expect(lab.track).toBe(track.id)
        }
      }
    }
  })

  it('gives every Cloud challenge a passing solution, failing Fix design, and registered brand icons', () => {
    const cloudProblems = PROBLEMS.filter(problem => problem.track === 'cloud')
    expect(cloudProblems).toHaveLength(43)
    const run = (design: NonNullable<(typeof cloudProblems)[number]['solution']>, problem: (typeof cloudProblems)[number]) =>
      simulate(
        design.nodes.map(node => ({ id: node.id, type: node.type, replicas: node.replicas ?? 1, config: node.config })),
        design.edges.map(([source, target]) => ({ source, target })),
        problem,
      )

    for (const problem of cloudProblems) {
      expect(problem.playable, problem.id).toBe(true)
      expect(problem.requirements?.length, problem.id).toBeGreaterThan(0)
      expect(problem.solution, problem.id).toBeDefined()
      expect(problem.broken, problem.id).toBeDefined()
      expect(run(problem.solution!, problem).score, `${problem.id} reference`).toBe(100)
      const brokenResult = run({ ...problem.broken!, explain: '' }, problem)
      expect(brokenResult.score, `${problem.id} broken ${JSON.stringify(brokenResult.checks)}`).toBeLessThan(100)

      for (const node of problem.solution!.nodes) {
        const component = COMPONENT_MAP[node.type]
        expect(component, `${problem.id}: ${node.type}`).toBeDefined()
        if (component?.group) {
          const brand = BRAND_SPECS.find(spec => spec.id === node.type)
          expect(brand?.icon, `${problem.id}: ${node.type} brand icon`).toBe(component.icon)
        }
      }
    }
  })
})
