import { COMPANY_PACKS, GUIDES, PROBLEMS } from '../content'
import type { RoleFamily, RoleRoadmap, RoleRoadmapSection, TrackId } from '../content/types'

export interface RoadmapGeneratorOptions {
  goalRole: string
  targetCompanies?: string[]
  weeks: number
  hoursPerWeek: number
  knownSkills: string[]
}

export interface RoadmapGeneratorResult {
  roadmap?: RoleRoadmap
  error?: string
}

const TRACK_FAMILY: Record<TrackId, RoleFamily> = {
  software: 'engineering',
  ml: 'data-ml',
  llm: 'ai-llm',
  agentic: 'ai-llm',
  cloud: 'cloud-platform',
  security: 'architecture',
}

function inferTrack(goalRole: string): TrackId {
  const lower = goalRole.toLowerCase()
  if (/security|application security|devsecops|threat model|iam/.test(lower)) return 'security'
  if (/agent|mcp|tool|autonomous|react loop/.test(lower)) return 'agentic'
  if (/cloud|aws|azure|gcp|kubernetes|terraform|sre|platform|landing/.test(lower)) return 'cloud'
  if (/llm|rag|prompt|genai|eval|fine-tun/.test(lower)) return 'llm'
  if (/ml|machine|feature store|drift|mlops|training|recommend|data/.test(lower)) return 'ml'
  return 'software'
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Deterministic, offline week-by-week planner. It never calls a model, so the
 * same inputs always produce the same roadmap and it works with no AI keys.
 */
export function generateCustomRoadmap(opts: RoadmapGeneratorOptions): RoadmapGeneratorResult {
  const { goalRole, weeks, hoursPerWeek, knownSkills } = opts
  if (!goalRole || !goalRole.trim()) return { error: 'A target role is required' }
  if (!Number.isFinite(weeks) || weeks <= 0) return { error: 'Weeks must be greater than 0' }
  if (!Number.isFinite(hoursPerWeek) || hoursPerWeek <= 0) return { error: 'Hours per week must be greater than 0' }

  const track = inferTrack(goalRole)
  const known = new Set(knownSkills.map(normalize))

  const trackGuides = GUIDES.filter(g => g.track === track)
  const otherGuides = GUIDES.filter(g => g.track !== track)
  const pool = [...trackGuides, ...otherGuides]

  const trackProblems = PROBLEMS.filter(p => p.track === track && p.playable)
  const otherProblems = PROBLEMS.filter(p => p.track !== track && p.playable)
  const companyProblemIds = new Set(
    (opts.targetCompanies ?? []).flatMap(id => COMPANY_PACKS.find(pack => pack.id === id)?.problemIds ?? []),
  )
  const prioritizedCompanyProblems = [...trackProblems, ...otherProblems]
    .filter(problem => companyProblemIds.has(problem.id))
  const problemPool = [
    ...prioritizedCompanyProblems,
    ...[...trackProblems, ...otherProblems].filter(problem => !companyProblemIds.has(problem.id)),
  ]

  const isKnown = (text: string) => {
    const n = normalize(text)
    for (const skill of known) if (skill && n.includes(skill)) return true
    return false
  }

  // Known skills are skipped first so the plan spends weeks on new ground.
  const freshGuides = pool.filter(g => !isKnown(`${g.title} ${g.group}`))
  const freshProblems = problemPool.filter(p => !isKnown(`${p.title} ${p.section}`))
  const guides = freshGuides.length ? freshGuides : pool
  const problems = freshProblems.length ? freshProblems : problemPool

  const sections: RoleRoadmapSection[] = []
  for (let week = 0; week < weeks; week++) {
    const guide = guides[week % guides.length]
    const problem = problems[week % problems.length]
    const altGuide = guides[(week + 1) % guides.length]
    const guideSlugs = week % 3 === 2 ? [guide.slug, altGuide.slug] : [guide.slug]
    const problemIds = week % 2 === 0 ? [problem.id, problems[(week + 1) % problems.length].id] : [problem.id]
    sections.push({
      title: `Week ${week + 1}: ${guide.group}`,
      guideSlugs: [...new Set(guideSlugs)],
      problemIds: [...new Set(problemIds)],
    })
  }

  const roadmap: RoleRoadmap = {
    id: `custom-${normalize(goalRole).replace(/\s+/g, '-')}-${weeks}w`,
    name: `${goalRole} — ${weeks}-Week Plan`,
    family: TRACK_FAMILY[track],
    whoFor: `Learners targeting a ${goalRole} role${opts.targetCompanies?.length ? ` at ${opts.targetCompanies.join(', ')}` : ''}.`,
    prerequisites: knownSkills.length ? knownSkills : ['Basic distributed systems vocabulary'],
    estimatedHours: weeks * hoursPerWeek,
    availability: 'available',
    sections,
  }

  return { roadmap }
}
