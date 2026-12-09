import { expect, it } from 'vitest'
import { GUIDES, hasReviewableFix, problemById, resolveProblemMode } from '../src/content'
import { aiCoverage } from '../src/content/coverage/ai'
import { cachingDeliveryCoverage, cachingDeliveryScenarios } from '../src/content/coverage/caching-delivery'
import { chapterPractice, chapterRepairs, scenarioPractice } from '../src/content/coverage/chapter-practice'
import { cloudSecurityCoverage } from '../src/content/coverage/cloud-security'
import { evaluationRepairs } from '../src/content/coverage/evaluation-repairs'
import { softwareCoverage } from '../src/content/coverage/software'
import type { Problem } from '../src/content/types'
import { simulate } from '../src/sim/engine'

it('records exactly one valid coverage decision for every Learn chapter', () => {
  const map = { ...softwareCoverage, ...aiCoverage, ...cloudSecurityCoverage, ...cachingDeliveryCoverage }
  const mapped = Object.entries(map).flatMap(([slug, chapters]) =>
    Object.keys(chapters).map(id => `${slug}/${id}`),
  )
  const expected = GUIDES.flatMap(guide => guide.chapters.map(chapter => `${guide.slug}/${chapter.id}`))
  expect(mapped.sort()).toEqual(expected.sort())
  for (const [slug, chapters] of Object.entries(map)) {
    for (const [id, entry] of Object.entries(chapters)) {
      const key = `${slug}/${id}`
      const [kind, target, detail] = entry.split(':')
      expect(['reuse', 'extend', 'new', 'scenario'], key).toContain(kind)
      expect(target, key).toBeTruthy()
      if (kind === 'reuse' || kind === 'extend') {
        const problem = problemById(target)
        expect(problem?.id, key).toBe(target)
        expect(problem && hasReviewableFix(problem), key).toBe(true)
        expect(detail, key).toBeTruthy()
        if (kind === 'reuse') expect(problem?.requirements?.some(check => check.id === detail), key).toBe(true)
      }
    }
  }
})

it('checks every Learn chapter repair from a broken state', () => {
  const guides = GUIDES
  const usedScenarios: string[] = []
  const usedCases: string[] = []
  for (const guide of guides) {
    for (const chapter of guide.chapters) {
      const key = `${guide.slug}/${chapter.id}`
      const practice = chapterPractice(key)
      expect(practice, key).toBeDefined()
      if (practice?.kind === 'scenario') {
        const { scenario } = practice
        if (cachingDeliveryCoverage[guide.slug]) usedScenarios.push(practice.id)
        else usedCases.push(key)
        expect(scenario.options.length, key).toBeGreaterThan(1)
        expect(scenario.options[scenario.answer]?.evidence.trim(), key).toBeTruthy()
        expect(scenario.options.every(option => option.label.trim() && option.evidence.trim()), key).toBe(true)
        expect(new Set(scenario.options.map(option => option.label)).size, key).toBe(scenario.options.length)
        expect(scenarioPractice(practice.id)?.learnUrl, key).toBe(practice.learnUrl)
        continue
      }
      if (!practice) continue
      const { problem, requirement } = practice
      expect(resolveProblemMode(problem.fixId)?.mode, key).toBe('fix')
      const run = (design: NonNullable<Problem['broken']>) => simulate(
        design.nodes.map(node => ({ ...node, replicas: node.replicas ?? 1 })),
        design.edges.map(([source, target]) => ({ source, target })),
        problem,
      ).checks.find(check => check.req.id === requirement.id)?.pass
      expect(run(problem.broken!), key).toBe(false)
      expect(run(problem.solution!), key).toBe(true)
    }
  }
  expect(usedScenarios.sort()).toEqual(Object.keys(cachingDeliveryScenarios).sort())
  expect(usedCases.sort()).toEqual([...Object.keys(chapterRepairs), ...Object.keys(evaluationRepairs)].sort())
})

it('accepts one repair per evaluation fixture and computes evidence for both outcomes', () => {
  for (const [key, fixture] of Object.entries(evaluationRepairs)) {
    const practice = chapterPractice(key)
    expect(practice?.kind, key).toBe('scenario')
    if (practice?.kind !== 'scenario') continue
    expect(practice.evaluated, key).toBe(true)
    expect(fixture.options.filter(option => option.pass), key).toHaveLength(1)
    expect(practice.scenario.options[practice.scenario.answer].label, key)
      .toBe(fixture.options.find(option => option.pass)?.label)
  }
})
