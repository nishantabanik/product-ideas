// Shared shapes for the isometric concept lessons. Kept separate from the
// lesson registry so per-track content files can import types without creating
// a value-level import cycle.

export type IsoSignal = 'ok' | 'err' | 'warn' | 'info' | 'off'

export interface IsoFlow {
  a: string
  b: string
  t?: string
  err?: boolean
  walk?: boolean
}

export interface IsoStatus {
  id: string
  s: IsoSignal
  t: string
}

export type IsoAct = ({ k: 'flow' } & IsoFlow) | { k: 'say'; id: string; t: string }

export interface IsoNode {
  id: string
  label: string
  shape: string
  x: number
  y: number
  icon?: string
  sub?: string
}

export interface IsoZone {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

export interface IsoStep {
  id: string
  label: string
  t: string
  tag: string
  paragraphs: string[]
  keyIdea: string
  glossary?: readonly (readonly [term: string, definition: string])[]
  prediction?: {
    question: string
    options: readonly string[]
    correct: number
    explanation: string
  }
  add?: string[]
  del?: string[]
  hot?: string[]
  flow?: IsoFlow[]
  st?: IsoStatus[]
  acts?: IsoAct[]
}

export interface IsoLesson {
  summary: string
  goals: string[]
  nodes: IsoNode[]
  zones: IsoZone[]
  steps: IsoStep[]
}

export interface CoachPrompt {
  question: string
  answer: string
}
