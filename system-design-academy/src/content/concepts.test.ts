import { describe, expect, it } from 'vitest'
import { CONCEPTS, CONCEPT_TRACKS } from './concepts'
import { DIAGRAMS } from './diagrams'

describe('Concepts curriculum', () => {
  it('covers every requested specialization and security at three levels', () => {
    expect(CONCEPT_TRACKS.map(track => track.id)).toEqual(['foundations', 'software', 'ml', 'llm', 'agentic', 'cloud', 'security'])
    expect(Object.fromEntries(CONCEPT_TRACKS.map(track => [track.id, CONCEPTS.filter(concept => concept.track === track.id).length]))).toEqual({ foundations: 30, software: 15, ml: 13, llm: 13, agentic: 13, cloud: 13, security: 14 })
    for (const track of CONCEPT_TRACKS) {
      const lessons = CONCEPTS.filter(concept => concept.track === track.id)
      expect(lessons.length, `${track.id} should have a substantial curriculum`).toBeGreaterThanOrEqual(9)
      for (const level of ['Basic', 'Intermediate', 'Advanced']) {
        expect(lessons.some(concept => concept.level === level), `${track.id} needs ${level}`).toBe(true)
      }
    }
  })

  it('gives every lesson detailed teaching, practice, knowledge checks and references', () => {
    const slugs = new Set(CONCEPTS.map(concept => concept.slug))
    expect(slugs.size).toBe(CONCEPTS.length)
    for (const concept of CONCEPTS) {
      expect(concept.chapters.length, concept.slug).toBeGreaterThanOrEqual(5)
      expect(concept.chapters.some(chapter => chapter.id === 'analysis' && chapter.blocks.some(block => block.kind === 'table')), `${concept.slug} needs applied analysis`).toBe(true)
      expect(concept.sources.length, `${concept.slug} needs credible references`).toBeGreaterThan(0)
      expect(concept.prerequisites.every(slug => slugs.has(slug)), `${concept.slug} has a missing prerequisite`).toBe(true)
      expect(concept.nextSteps.length, `${concept.slug} needs a next learning step`).toBeGreaterThan(0)
      expect(concept.chapters.every(chapter => chapter.blocks.length > 0), concept.slug).toBe(true)
      const knowledgeCheck = concept.chapters.find(chapter => chapter.id === 'check')?.blocks.find(block => block.kind === 'quiz')
      expect(knowledgeCheck?.kind).toBe('quiz')
      if (knowledgeCheck?.kind === 'quiz') {
        expect(knowledgeCheck.options).toHaveLength(3)
        expect(knowledgeCheck.answer).toBeGreaterThanOrEqual(0)
        expect(knowledgeCheck.answer).toBeLessThan(knowledgeCheck.options.length)
      }
    }
    const correctPositions = new Set(CONCEPTS.map(concept => {
      const check = concept.chapters.find(chapter => chapter.id === 'check')?.blocks.find(block => block.kind === 'quiz')
      return check?.kind === 'quiz' ? check.answer : -1
    }))
    expect(correctPositions.size).toBe(3)
  })

  it('has working architecture diagrams for every track', () => {
    const diagrams = { software: 'request-path', ml: 'ml-lifecycle', llm: 'rag', agentic: 'agentic-loop-diag', cloud: 'k8s-arch-diag', security: 'security-threat-model' }
    for (const [track, id] of Object.entries(diagrams)) {
      expect(DIAGRAMS[id], `${track} diagram`).toBeDefined()
      expect(DIAGRAMS[id].nodes.length, `${track} diagram nodes`).toBeGreaterThanOrEqual(4)
      expect(DIAGRAMS[id].edges.length, `${track} diagram edges`).toBeGreaterThanOrEqual(3)
    }
  })
})
