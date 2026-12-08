import { describe, expect, it } from 'vitest'
import { conceptBySlug, conceptSteps } from '../src/content/concepts'
import { ISO_COACH } from '../src/content/iso-coach'
import { ISO_COMPONENTS } from '../src/content/iso-components'
import { ISO_LESSONS } from '../src/content/iso-lessons'

describe('isometric Software walkthroughs', () => {
  for (const [slug, lesson] of Object.entries(ISO_LESSONS)) {
    it(`${slug} is a long, linkable walkthrough with a check step`, () => {
      const concept = conceptBySlug(slug)
      expect(concept, slug).toBeTruthy()
      expect(lesson.steps.length).toBeGreaterThanOrEqual(11)
      expect(lesson.steps.length).toBeLessThanOrEqual(13)

      const stepIds = lesson.steps.map(step => step.id)
      expect(new Set(stepIds).size).toBe(stepIds.length)
      expect(stepIds[0]).toBe('understand')
      expect(stepIds.at(-1)).toBe('check')
      expect(conceptSteps(concept!).map(step => step.id)).toEqual(stepIds)
      expect(Object.keys(ISO_COACH[slug]).sort()).toEqual([...stepIds].sort())
      expect(lesson.steps.filter(step => step.prediction)).toHaveLength(1)
      const predictionIndex = lesson.steps.findIndex(step => step.prediction)
      const prediction = lesson.steps[predictionIndex].prediction!
      expect(prediction.options[prediction.correct]).toBeTruthy()
      expect(lesson.steps[predictionIndex + 1]?.flow?.some(flow => flow.err)).toBe(true)
      expect(lesson.steps.flatMap(step => step.glossary ?? []).every(([term, definition]) => term && definition)).toBe(true)

      const known = new Set([...lesson.nodes.map(node => node.id), ...lesson.zones.map(zone => zone.id)])
      const visible = new Set(known)
      for (const step of lesson.steps) for (const id of step.add ?? []) visible.delete(id)
      const rootNodes = new Set(lesson.nodes.map(node => node.id))

      for (const step of lesson.steps) {
        const prompts = ISO_COACH[slug][step.id]
        expect(prompts).toHaveLength(5)
        expect(new Set(prompts.map(prompt => prompt.question)).size).toBe(5)
        expect(prompts.every(prompt => prompt.answer.trim().length > 0)).toBe(true)
        expect(step.t.length, step.id).toBeGreaterThan(10)
        expect(step.tag.length, step.id).toBeGreaterThan(2)
        expect(step.keyIdea.length, step.id).toBeGreaterThan(20)
        expect(step.paragraphs.length, step.id).toBeGreaterThanOrEqual(2)
        expect(step.paragraphs.join(' ').split(/\s+/).length, step.id).toBeGreaterThan(45)

        for (const id of step.add ?? []) {
          expect(known.has(id), `${step.id} adds unknown ${id}`).toBe(true)
          expect(visible.has(id), `${step.id} adds ${id} twice`).toBe(false)
          visible.add(id)
        }
        for (const id of step.del ?? []) {
          expect(visible.has(id), `${step.id} deletes absent ${id}`).toBe(true)
          visible.delete(id)
        }
        for (const id of step.hot ?? []) expect(visible.has(id), `${step.id} highlights hidden ${id}`).toBe(true)
        for (const status of step.st ?? []) expect(visible.has(status.id), `${step.id} statuses hidden ${status.id}`).toBe(true)
        for (const flow of step.flow ?? []) {
          expect(rootNodes.has(flow.a), `${step.id} flows from unknown ${flow.a}`).toBe(true)
          expect(rootNodes.has(flow.b), `${step.id} flows to unknown ${flow.b}`).toBe(true)
          expect(flow.a, step.id).not.toBe(flow.b)
        }
      }

      for (const node of lesson.nodes) {
        expect(ISO_COMPONENTS[slug]?.[node.id], node.id).toBeTruthy()
        expect(node.x, node.id).toBeTypeOf('number')
        expect(node.y, node.id).toBeTypeOf('number')
        expect(node.label.length, node.id).toBeGreaterThan(0)
      }
    })
  }
})
