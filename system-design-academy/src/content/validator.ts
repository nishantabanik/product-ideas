import type { Guide, Problem } from './types'
import { COMPONENT_MAP } from './components'
import { simulate } from '../sim/engine'

export interface ValidationResult {
  valid: boolean
  errors: string[]
  warnings?: string[]
  simScore?: number
  brokenScore?: number
}

type NodeLike = { id: string; type: string; replicas?: number; config?: Record<string, string> }
type DesignLike = { nodes: NodeLike[]; edges: [string, string][] }

const VALID_TRACKS = new Set(['software', 'ml', 'llm', 'agentic', 'cloud', 'security'])
const VALID_LEVELS = new Set(['easy', 'medium', 'hard'])

const toSimNodes = (d: DesignLike) => d.nodes.map(n => ({ id: n.id, type: n.type, replicas: n.replicas ?? 1, config: n.config }))
const toSimEdges = (d: DesignLike) => d.edges.map(([source, target]) => ({ source, target }))

function checkNodeTypes(design: DesignLike, label: string, errors: string[]): boolean {
  const before = errors.length
  if (!Array.isArray(design.nodes) || !Array.isArray(design.edges)) {
    errors.push(`${label}: design must include nodes and edges arrays`)
    return false
  }
  const seen = new Set<string>()
  for (const node of design.nodes) {
    if (seen.has(node.id)) errors.push(`${label}: duplicate node id "${node.id}"`)
    seen.add(node.id)
    if (!COMPONENT_MAP[node.type]) errors.push(`${label}: unknown component type "${node.type}" on node "${node.id}"`)
  }
  const ids = new Set(design.nodes.map(n => n.id))
  for (const [from, to] of design.edges) {
    if (!ids.has(from)) errors.push(`${label}: dangling edge source "${from}"`)
    if (!ids.has(to)) errors.push(`${label}: dangling edge target "${to}"`)
  }
  return errors.length === before
}

/** Validate an authored problem: schema, component types, and simulator outcomes. */
export function validateProblem(input: unknown): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Problem must be an object'] }
  }

  const result = (simScore?: number, brokenScore?: number): ValidationResult => ({ valid: errors.length === 0, errors, warnings, simScore, brokenScore })

  const p = input as Partial<Problem>

  if (!p.id || !String(p.id).trim()) errors.push('Missing problem id')
  if (!p.title || !String(p.title).trim()) errors.push('Missing problem title')
  if (!p.track || !VALID_TRACKS.has(p.track)) errors.push('Invalid or missing track')
  if (!p.level || !VALID_LEVELS.has(p.level)) errors.push('Invalid or missing difficulty level')
  if (!p.slug || !String(p.slug).trim()) errors.push('Missing slug')

  if (p.playable && !p.solution) errors.push('Playable problem requires a solution design')
  if (!p.statement?.trim()) warnings.push('Add a learner-facing problem statement')
  if (!p.concepts?.length) warnings.push('Add at least one concept')
  if (p.playable && !p.requirements?.length) warnings.push('Playable problem should include at least one checkable requirement')
  if (p.playable && !p.hint?.trim()) warnings.push('Playable problem should include a hint')
  if (p.playable && !p.solution?.explain?.trim()) warnings.push('Playable problem should explain its reference solution')
  if (p.playable && !p.broken) warnings.push('Add a broken design to enable Fix mode')
  if (p.broken && p.solution && JSON.stringify(p.broken) === JSON.stringify(p.solution)) errors.push('Broken design must differ from the reference solution')
  if (p.requirements?.some(requirement => !Number.isFinite(requirement.points) || requirement.points < 0)) errors.push('Requirement points must be finite and non-negative')
  if (p.requirements?.length && p.requirements.reduce((total, requirement) => total + requirement.points, 0) !== 100) {
    warnings.push('Requirement points should total 100')
  }
  const solStructOk = p.solution ? checkNodeTypes(p.solution as DesignLike, 'solution', errors) : false
  if (p.broken) checkNodeTypes(p.broken as DesignLike, 'broken', errors)

  let simScore: number | undefined
  let brokenScore: number | undefined

  if (p.solution && solStructOk) {
    if (!p.solution.nodes.length) errors.push('Solution design has no nodes')
    const res = simulate(toSimNodes(p.solution as DesignLike), toSimEdges(p.solution as DesignLike), {
      trafficRps: p.trafficRps,
      readRatio: p.readRatio,
      requirements: p.requirements,
    })
    simScore = res.score
    if (p.playable && res.score < 100) errors.push(`Solution design scores ${res.score}/100 on simulate(); expected 100`)
  }

  if (p.broken && Array.isArray(p.broken.nodes) && Array.isArray(p.broken.edges)) {
    const res = simulate(toSimNodes(p.broken as DesignLike), toSimEdges(p.broken as DesignLike), {
      trafficRps: p.trafficRps,
      readRatio: p.readRatio,
      requirements: p.requirements,
    })
    brokenScore = res.score
    if (p.playable && res.score >= 100) errors.push(`Broken design must score below 100 but scored ${res.score}/100`)
    if (!p.broken.nodes.length) errors.push('Broken design has no nodes')
  }

  return result(simScore, brokenScore)
}

/** Validate structural requirements and report high-value learner-content gaps. */
export function validateGuide(input: unknown): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Guide must be an object'] }
  }
  const g = input as Partial<Guide>
  if (!g.slug || !String(g.slug).trim()) errors.push('Missing guide slug')
  if (!g.title || !String(g.title).trim()) errors.push('Missing guide title')
  if (g.track && !VALID_TRACKS.has(g.track)) errors.push(`Invalid guide track "${g.track}"`)
  if (!g.intro?.trim()) warnings.push('Add a learner-facing guide introduction')
  if (!g.outcome?.trim()) warnings.push('Add a measurable learner outcome')
  if (!Array.isArray(g.labIds)) errors.push('Guide labIds must be an array')
  if (g.references !== undefined && !Array.isArray(g.references)) {
    errors.push('Guide references must be an array')
  } else if (g.references?.some(reference => !reference.label?.trim() || !/^https?:\/\//.test(reference.url))) {
    errors.push('Guide references require a label and an HTTP(S) URL')
  } else if (!g.references?.length) {
    warnings.push('Add at least one traceable reference')
  }
  if (!Array.isArray(g.chapters) || g.chapters.length === 0) {
    errors.push('Guide requires at least one chapter')
  } else {
    g.chapters.forEach((chapter, i) => {
      if (!chapter.id) errors.push(`Chapter ${i + 1} is missing an id`)
      if (!chapter.title) errors.push(`Chapter ${i + 1} is missing a title`)
      if (!Array.isArray(chapter.blocks) || chapter.blocks.length === 0) {
        errors.push(`Chapter ${i + 1} has no content blocks`)
      }
    })
  }
  return { valid: errors.length === 0, errors, warnings }
}
