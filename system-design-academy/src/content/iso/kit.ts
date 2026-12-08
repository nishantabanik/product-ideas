import type { CoachPrompt, IsoFlow, IsoLesson, IsoNode, IsoSignal, IsoStatus, IsoStep, IsoZone } from '../iso-types'

/** Flow helper. The fourth argument marks a refused or failed step. */
export const flow = (a: string, b: string, t?: string, err = false): IsoFlow => ({ a, b, t, err })

/** Status helper: the signal is one of ok, err, warn, info, off. */
export const status = (id: string, s: IsoSignal, t: string): IsoStatus => ({ id, s, t })

/** One scene = one lesson step plus the five authored questions for that scene. */
export interface LessonScene {
  step: IsoStep
  prompts: readonly (readonly [question: string, answer: string])[]
}

/** Everything a concept needs: the walkthrough, its coach prompts, and its component notes. */
export interface LessonEntry {
  slug: string
  lesson: IsoLesson
  coach: Record<string, readonly CoachPrompt[]>
  components: Record<string, string>
}

/**
 * Assemble one lesson so the step list, coach prompts and component notes cannot
 * drift apart. Content files stay plain data; validation lives in the tests.
 */
export function makeLesson(input: {
  slug: string
  summary: string
  goals: string[]
  nodes: IsoNode[]
  zones?: IsoZone[]
  scenes: LessonScene[]
  components: Record<string, string>
}): LessonEntry {
  return {
    slug: input.slug,
    lesson: {
      summary: input.summary,
      goals: input.goals,
      nodes: input.nodes,
      zones: input.zones ?? [],
      steps: input.scenes.map(scene => scene.step),
    },
    coach: Object.fromEntries(input.scenes.map(scene => [
      scene.step.id,
      scene.prompts.map(([question, answer]) => ({ question, answer })),
    ])),
    components: input.components,
  }
}
