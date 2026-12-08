import { describe, expect, it } from 'vitest'
import { conceptBySlug, conceptSteps } from '../src/content/concepts'
import { ISO_LESSONS } from '../src/content/iso-lessons'
import { VISUAL_CONCEPTS } from '../src/content/visual-concepts'

describe('beginner-friendly Software walkthroughs', () => {
  for (const [slug, lesson] of Object.entries(VISUAL_CONCEPTS)) {
    if (!lesson) continue
    it(`${slug} teaches in eight or nine valid scenes`, () => {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(8)
      expect(lesson.steps.length).toBeLessThanOrEqual(9)
      const stepIds = lesson.steps.map(step => step.chapterId)
      expect(new Set(stepIds).size).toBe(stepIds.length)
      expect(stepIds).toEqual(expect.arrayContaining(['understand', 'mechanism', 'apply', 'analysis', 'check']))
      const routedIds = conceptSteps(conceptBySlug(slug)!).map(step => step.id)
      expect(routedIds).toEqual(ISO_LESSONS[slug]?.steps.map(step => step.id) ?? stepIds)
      const nodes = new Set(lesson.nodes.map(node => node.id))
      for (const step of lesson.steps) {
        expect(step.paragraphs.length).toBeGreaterThanOrEqual(1)
        expect(step.paragraphs.join(' ').split(/\s+/).length).toBeLessThan(95)
        for (const scene of step.alternate ? [step, step.alternate] : [step]) {
          for (const node of Object.keys(scene.states)) expect(nodes.has(node), node).toBe(true)
          for (const flow of scene.flows) {
            expect(scene.states[flow.from], `missing ${flow.from}`).toBeTruthy()
            expect(scene.states[flow.to], `missing ${flow.to}`).toBeTruthy()
            expect(flow.from).not.toBe(flow.to)
          }
        }
      }
    })
  }
})
