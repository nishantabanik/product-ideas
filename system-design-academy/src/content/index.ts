import { GUIDES_SOFTWARE_A } from './guides-software-a'
import { GUIDES_SOFTWARE_B } from './guides-software-b'
import { GUIDES_SOFTWARE_C } from './guides-software-c'
import { GUIDES_ML_LLM } from './guides-ml-llm'
import { GUIDES_ML_EXTRA } from './guides-ml-extra'
import { GUIDES_LLM_EXTRA } from './guides-llm-extra'
import { GUIDES_AGENTIC } from './guides-agentic'
import { GUIDES_CLOUD } from './guides-cloud'
import { SECURITY_GUIDES } from './security'
import { PROBLEMS } from './problems'
import { ROLES, roleById } from './roles'
import { COMPANY_PACKS, companyPackById } from './companies'
import { CASE_STUDIES } from './cases'
import { CLOUD_PROVIDERS, cloudProviderById } from './cloud-providers'
import type { Guide, Problem, TrackId, WidgetName } from './types'

export const GUIDES: Guide[] = [
  ...GUIDES_SOFTWARE_A,
  ...GUIDES_SOFTWARE_B,
  ...GUIDES_SOFTWARE_C,
  ...GUIDES_ML_LLM,
  ...GUIDES_ML_EXTRA,
  ...GUIDES_LLM_EXTRA,
  ...GUIDES_AGENTIC,
  ...GUIDES_CLOUD,
  ...SECURITY_GUIDES,
]
export { PROBLEMS, ROLES, roleById, COMPANY_PACKS, companyPackById, CASE_STUDIES, CLOUD_PROVIDERS, cloudProviderById }

/** Interactive widgets, appended to the chapter whose title matches (falls back to chapter 2). */
const WIDGETS: [slug: string, chapter: RegExp, name: WidgetName][] = [
  ['caching', /hit|miss/i, 'cache-latency'],
  ['servers-compute', /throughput|latency|concurren/i, 'littles-law'],
  ['servers-compute', /capacity|headroom|scaling/i, 'replica-sizing'],
  ['autoscaling', /capacity|headroom|scal/i, 'replica-sizing'],
  ['reliability-patterns', /redundan|failure|availab|timeout/i, 'availability'],
  ['llm-serving-cost', /token|cost|budget/i, 'token-cost'],
  ['rag-foundations', /token/i, 'token-cost'],
]
for (const [slug, re, name] of WIDGETS) {
  const g = GUIDES.find(x => x.slug === slug)
  if (!g) continue
  const ch = g.chapters.find(c => re.test(c.title)) ?? g.chapters[1]
  if (ch && !ch.blocks.some(b => b.kind === 'widget' && b.name === name)) ch.blocks.push({ kind: 'widget', name })
}

export const TRACKS: { id: TrackId; name: string; short: string }[] = [
  { id: 'software', name: 'Software System Design', short: 'System Design' },
  { id: 'ml', name: 'ML & AI System Design', short: 'ML / AI' },
  { id: 'llm', name: 'LLM & GenAI Systems', short: 'LLM / GenAI' },
  { id: 'agentic', name: 'Agentic AI', short: 'Agentic AI' },
  { id: 'cloud', name: 'Cloud & Platform Engineering', short: 'Cloud & Platform' },
  { id: 'security', name: 'Security Engineering', short: 'Security' },
]

export const TRACK_BADGE: Record<TrackId, { label: string; short: string; cls: string }> = {
  software: { label: 'Software System Design', short: 'System Design', cls: 'text-sky-400 border-sky-400/30 bg-sky-400/10' },
  ml: { label: 'ML & AI System Design', short: 'ML / AI', cls: 'text-violet-400 border-violet-400/30 bg-violet-400/10' },
  llm: { label: 'LLM & GenAI Systems', short: 'LLM / GenAI', cls: 'text-amber-400 border-amber-400/30 bg-amber-400/10' },
  agentic: { label: 'Agentic AI', short: 'Agentic AI', cls: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10' },
  cloud: { label: 'Cloud & Platform Engineering', short: 'Cloud & Platform', cls: 'text-cyan-400 border-cyan-400/30 bg-cyan-400/10' },
  security: { label: 'Security Engineering', short: 'Security', cls: 'text-rose-400 border-rose-400/30 bg-rose-400/10' },
}

const norm = (s: string) => s.toLowerCase().replace(/^expert:\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim()

export const problemById = (idOrPairId: string): Problem | undefined => {
  const key = idOrPairId.trim()
  if (!key) return undefined
  const upper = key.toUpperCase()
  return PROBLEMS.find(
    p => p.id === key || p.buildId === key || p.fixId === key || p.id.toUpperCase() === upper || p.buildId.toUpperCase() === upper || p.fixId.toUpperCase() === upper,
  )
}

export const problemModeFor = (idOrPairId: string, p?: Problem): 'build' | 'fix' =>
  p && idOrPairId.trim().toUpperCase() === p.fixId.toUpperCase() && p.fixId !== p.buildId ? 'fix' : 'build'

export const resolveProblemMode = (idOrPairId: string): { problem: Problem; mode: 'build' | 'fix' } | undefined => {
  const problem = problemById(idOrPairId)
  if (!problem) return undefined
  return { problem, mode: problemModeFor(idOrPairId, problem) }
}

export const hasReviewableFix = (p: Problem): boolean =>
  Boolean(p.playable && p.broken && p.requirements?.length && p.fixId !== p.buildId)

/** Problems belonging to a guide: explicit labIds, else matched by section name. */
export function labsFor(g: Guide): Problem[] {
  if (g.labIds.length) return g.labIds.map(id => problemById(id)).filter(Boolean) as Problem[]
  const t = norm(g.title)
  return PROBLEMS.filter(p => p.track === g.track && (norm(p.section) === t || (g.tier === 'Expert' && p.section.startsWith('Expert'))))
}

export const guideBySlug = (slug: string) => GUIDES.find(g => g.slug === slug)
export const guideForProblem = (p: Problem) => GUIDES.find(g => g.labIds.includes(p.id)) ?? GUIDES.find(g => g.track === p.track && norm(g.title) === norm(p.section))

/** Roadmap groups per track, in guide order. */
export function groupsFor(track: TrackId) {
  const out: { tier: string; group: string; guides: Guide[] }[] = []
  const grouped = new Map<string, { tier: string; group: string; guides: Guide[] }>()
  for (const g of GUIDES.filter(x => x.track === track)) {
    const key = `${g.tier}:${g.group}`
    let group = grouped.get(key)
    if (!group) {
      group = { tier: g.tier, group: g.group, guides: [] }
      grouped.set(key, group)
      out.push(group)
    }
    group.guides.push(g)
  }
  return out
}

/** Expert problems grouped by their 'Expert: X' section. */
export function expertGroups() {
  const m = new Map<string, Problem[]>()
  for (const p of PROBLEMS.filter(p => p.section.startsWith('Expert'))) m.set(p.section.replace('Expert: ', ''), [...(m.get(p.section.replace('Expert: ', '')) ?? []), p])
  return [...m.entries()]
}
